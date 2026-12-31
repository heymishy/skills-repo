# Definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Result:** 4 epics, 15 stories, risk-first slicing.

**Nothing has been saved.** I have no file access in this run, so the artefacts below need saving to the paths shown, and the pipeline state is not updated.

### Needs attention first

1. **FastPay certification is a hard go-live gate, but it is missing from the discovery Constraints.** It appears only in Background (clause 7.3: no live volume before certification, about 4-8 weeks from application). I treat it as constraint **C3** and apply it to each affected story.
2. **External lead times may set the go-live date.** Network connectivity could take up to 3 months. If certification can only start after that, the two add up to about 21 weeks. S1.1 establishes whether they can overlap.
3. **Automatic fallback could pay a supplier twice.** If FastPay times out after accepting a payment, resending it via the correspondent duplicates it. S3.4 switches new payments within 30 seconds but holds payments with an unknown outcome.
4. **Fallback works against M1.** Fallback payments take about 3 business days, so if more than 5% of NZD/PHP payments fall back, the p95 target is missed.
5. **Moving the other 11 corridors supports neither metric.** It is approved MVP scope, so I kept it, but it should not hold up NZD/PHP.

## Steps 1-3: Scope, strategy and structure

- **Entry condition:** Met. Discovery is Approved, and benefit-metric is Active with 2 targeted metrics.
- **Discovery age:** It is dated 2026-04-12, over 8 months ago. Check whether the API spec review, network assessment and orchestration spike have since finished.
- **Loaded:** 4 MVP items, 2 metrics, 3 personas.
- **Not available to check:** `architecture-guardrails.md`, `reference/`, the standards index and existing migration files. Guardrails are therefore recorded as **not assessed**, and no `domain` tags are set.
- **Slicing strategy selected: 4, risk-first.** The largest risks are external (certification, network, unconfirmed idempotency) and have long lead times.

| Constraint | Text | Gate type |
|---|---|---|
| C1 | NZD/PHP settles within 4 business hours at p95 | Technical requirement |
| C2 | Fallback activates automatically within 30 seconds of FastPay availability failure | Technical requirement |
| **C3** | FastPay certification required before any live volume (scheme rules, clause 7.3) | **Contractual process gate, third-party assessed** |

| Epic | Stories | Rationale |
|---|---|---|
| 1. FastPay readiness | 3 | Starts long-lead external work |
| 2. Corridor routing engine | 4 | Replaces static configuration |
| 3. NZD/PHP on FastPay | 6 | Integration, certification, go-live |
| 4. Corridor visibility | 2 | Separate persona, and largely independent of the FastPay build |

---

## Epic 1: FastPay readiness
`epics/fastpay-readiness.md` | **Slicing strategy:** Risk-first | **Guardrails:** Not assessed

**Goal:** Resolve the external unknowns that could invalidate the design or delay go-live.

The diagram shows logical modules, not verified repository paths.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Existing payment orchestration] --> ENGINE[Routing engine]\n    ENGINE --> RULES[Routing rules store]\n    ENGINE --> GATE[Certification gate]\n    GATE --> FP[FastPay adapter]\n    ENGINE --> CORR[Existing correspondent adapter]\n    HEALTH[FastPay availability monitor] --> ENGINE\n    FP --> STATUS[Payment status events]\n    CORR --> STATUS\n    STATUS --> VIEW[Corridor status view]\n    STATUS --> LAT[Settlement latency reporting]\n    FP --> RECON[Settlement reconciliation]"}}---

### S1.1: Confirm the FastPay integration contract
`stories/s1-1-confirm-fastpay-contract.md` | Complexity 2 | MVP item 3

**As an** International Payments Engineer, **I want** FastPay's API behaviour and certification prerequisites confirmed in writing, **so that** M1 (settlement latency) is not put at risk by a design built on wrong assumptions.

**Acceptance criteria**
- **AC1:** Given the FastPay API specification, when the review completes, then a written finding states whether submission is idempotent, citing the specification section or FastPay's written reply.
- **AC2:** Given idempotency is absent or unconfirmed, when the finding is recorded, then `decisions.md` names an alternative duplicate-prevention approach and S3.1 and S3.4 are updated to match.
- **AC3:** Given FastPay's certification guidance, when the review completes, then a checklist records the application prerequisites, required evidence, test environment, need for production connectivity, and recertification rules after changes.

**Architecture constraints:** None. This story produces documentation only.
**Dependencies:** [External: FastPay specification and technical assurance contact]
**Out of scope:** Building the integration; INR and VND corridor contracts.
**NFRs:** No credentials or customer data in the findings.

### S1.2: Establish the network path to FastPay
`stories/s1-2-fastpay-network-path.md` | Complexity 2 | MVP item 3

**As an** International Payments Engineer, **I want** an approved network path from the bank's DMZ to FastPay, **so that** payments can use the faster network and move M1.

**Acceptance criteria**
- **AC1:** Given a connectivity request, when the network team completes its capacity assessment, then a delivery date and named owner are recorded.
- **AC2:** Given that date is more than 3 months after the request, when it is recorded, then a risk with the revised go-live impact is logged and assigned to an owner.
- **AC3:** Given the proposed path, when security review completes, then the approved source, destination, port and authentication rules are recorded.

**Deferred by the platform gate:** Successful connection to FastPay production (D-03).
**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.` Connectivity must not itself enable live routing.
**Dependencies:** [External: bank network team]
**Out of scope:** Payment submission; connectivity for other corridors.
**NFRs:** Encrypted transport; access limited to approved endpoints.

### S1.3: Submit the FastPay certification application
`stories/s1-3-submit-certification-application.md` | Complexity 1 | MVP item 3

**As an** International Payments Engineer, **I want** the application submitted as early as FastPay permits, **so that** the 4-8 week process does not needlessly delay M1.

**Acceptance criteria**
- **AC1:** Given the S1.1 checklist, when all application prerequisites are met, then the application is submitted and FastPay's acknowledgement and date are recorded.
- **AC2:** Given the acknowledgement, when the plan is updated, then it shows the 4-week and 8-week dates and no live FastPay volume before certification.
- **AC3:** Given the certification areas (API integration, reconciliation, exception handling), when the evidence plan is reviewed, then each area has an owner and a supplying story.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S1.1
**Out of scope:** Passing certification (S3.5).
**NFRs:** Application records retained for audit.

---

## Epic 2: Corridor routing engine
`epics/corridor-routing-engine.md` | **Slicing strategy:** Risk-first | **Guardrails:** Not assessed

**Goal:** Replace static routing configuration without changing payment outcomes at cutover.

### S2.1: Evaluate routes programmatically for all 12 corridors
`stories/s2-1-routing-rules-engine.md` | Complexity 3 | MVP item 1

**As an** International Payments Engineer, **I want** routes decided by a rules engine, **so that** NZD/PHP can be directed to FastPay and move M1.

**Acceptance criteria**
- **AC1:** Given rules for all 12 corridors, when a payment is evaluated, then the engine returns one route and the identifier of the rule applied.
- **AC2:** Given an agreed set of historical payments covering all 12 corridors, when they are evaluated in shadow mode, then every route matches the static configuration and live routing is unchanged.
- **AC3:** Given no matching rule, when a payment is evaluated, then it is held with a visible "no route" reason and is not sent.
- **AC4:** Given no recorded FastPay certificate, when a production rule selects FastPay, then the engine refuses that route and logs the refusal.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.` Extend existing orchestration, subject to the spike.
**Dependencies:** [External: orchestration technical spike, result required before build]
**Out of scope:** Live cutover; rule editing; FX rates.
**NFRs:** Decisions are auditable; decision latency target to be set at `/test-plan`.

---CANVAS-JSON: {"type":"data-model","title":"Data model: routing rules","content":{"mermaid":"erDiagram\n    ROUTING_RULES {\n        uuid id PK\n        text corridor\n        text route\n        integer priority\n        integer version\n        text status\n        timestamptz effective_from\n    }"}}---

### S2.2: Cut NZD/PHP over to the routing engine
`stories/s2-2-cutover-nzd-php.md` | Complexity 2 | MVP item 1 | **Uses `migration-story.md`**

**As an** International Payments Engineer, **I want** NZD/PHP routed by the engine while still using the correspondent, **so that** the later FastPay switch, which moves M1, is a separate low-risk change.

**Acceptance criteria**
- **AC1:** Given S2.1 parity has passed, when NZD/PHP is cut over, then new payments use the engine and still go to the existing correspondent.
- **AC2:** Given payments in flight at cutover, when it completes, then each has exactly one submission.
- **AC3:** Given a route mismatch after cutover, when rollback is triggered, then new payments use static configuration again and no payment is resubmitted.

**Cutover and rollback:** NZD/PHP only. Static configuration is retained until parity is signed off.
**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S2.1
**Out of scope:** FastPay routing; the other 11 corridors.
**NFRs:** No payment loss or duplication.

### S2.3: Change routing rules without a deployment
`stories/s2-3-change-rules-without-deployment.md` | Complexity 2 | MVP item 1

**As an** International Payments Engineer, **I want** to change an approved rule without a deployment window, **so that** I can tune NZD/PHP routing quickly to protect M1.

**Acceptance criteria**
- **AC1:** Given a valid rule change, when a second authorised person approves it, then it applies to new payments without a deployment.
- **AC2:** Given an unapproved or invalid change, when activation is attempted, then it is rejected with a reason and the current rule stays active.
- **AC3:** Given an active change, when an engineer reverts it, then the previous version applies to new payments and both actions appear in the audit history.
- **AC4:** Given no recorded FastPay certificate, when activation of a production FastPay rule is attempted, then it is rejected even if approved.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S2.1
**Out of scope:** A graphical rule editor; merchant access.
**NFRs:** Role-based access; two-person approval (my proposed control); audit trail.

---CANVAS-JSON: {"type":"data-model","title":"Data model: routing rule changes","content":{"mermaid":"erDiagram\n    ROUTING_RULES {\n        uuid id PK\n        text corridor\n        text route\n        integer priority\n        integer version\n        text status\n        timestamptz effective_from\n    }\n    ROUTING_RULE_CHANGES {\n        uuid id PK\n        uuid routing_rule_id FK\n        text action\n        text requested_by\n        text approved_by\n        timestamptz created_at\n    }\n    ROUTING_RULES ||--o{ ROUTING_RULE_CHANGES : has"}}---

### S2.4: Cut over the remaining 11 corridors
`stories/s2-4-cutover-remaining-corridors.md` | Complexity 2 | MVP item 1 | **Uses `migration-story.md`**

**As an** International Payments Engineer, **I want** the other 11 corridors moved to the engine, **so that** static routing files can be retired. ⚠️ **No metric linkage; see Step 5.**

**Acceptance criteria**
- **AC1:** Given a corridor has passed parity, when it is cut over, then its new payments use the engine and keep their existing route.
- **AC2:** Given one corridor shows a mismatch, when it is rolled back, then the other corridors are unaffected.
- **AC3:** Given all 12 corridors have completed the agreed observation period, when static configuration is retired, then no production routing decision reads it.

**Cutover and rollback:** Corridor by corridor, each independently reversible.
**Architecture constraints:** C3 does not apply, as these corridors do not use FastPay.
**Dependencies:** S2.1, S2.2
**Out of scope:** Moving INR or VND to FastPay; settlement improvements on these corridors.
**NFRs:** No payment loss or duplication.

---

## Epic 3: NZD/PHP on FastPay
`epics/nzd-php-fastpay.md` | **Slicing strategy:** Risk-first | **Guardrails:** Not assessed

**Goal:** Deliver certified, faster NZD/PHP settlement with safe fallback.

The ACs for S3.1-S3.4 are testable against a stub built from the FastPay specification. Sandbox runs are deferred until S1.1 confirms a sandbox exists (D-03).

### S3.1: Submit an NZD/PHP payment once through FastPay
`stories/s3-1-submit-fastpay-payment.md` | Complexity 3 | MVP item 3

**As an** SME Business Owner, **I want** my NZD/PHP supplier payment sent through FastPay, **so that** it settles within the M1 target instead of 3 business days.

**Acceptance criteria**
- **AC1:** Given a valid NZD/PHP payment routed to FastPay, when it is submitted, then FastPay's reference is stored against the bank's payment reference.
- **AC2:** Given a network failure during submission, when the payment is retried, then the FastPay stub holds exactly one payment for that reference.
- **AC3:** Given a timeout with no confirmed outcome, when the attempt ends, then the payment is marked "outcome unknown" and is not sent by another route.
- **AC4:** Given a payment missing a FastPay-required field, when submission is attempted, then it is stopped before sending and the field is identified.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.` C1 applies. Use the existing FX rate feed.
**Dependencies:** S1.1, S2.1
**Out of scope:** Fallback; reconciliation; FX calculation changes.
**NFRs:** Encryption in transit; managed credentials; no full account details in logs.

---CANVAS-JSON: {"type":"data-model","title":"Data model: payment submissions","content":{"mermaid":"erDiagram\n    PAYMENT_SUBMISSIONS {\n        uuid id PK\n        text payment_reference\n        text route\n        text idempotency_key UK\n        text external_reference\n        text outcome\n        timestamptz submitted_at\n    }"}}---

### S3.2: Process FastPay outcomes and exceptions
`stories/s3-2-fastpay-outcomes-exceptions.md` | Complexity 2 | MVP items 2 and 3

**As an** FX Operations Analyst, **I want** each FastPay outcome recorded and exceptions identified, **so that** problem payments are resolved before they damage M1.

**Acceptance criteria**
- **AC1:** Given a settlement confirmation, when it is received, then the payment shows "settled" with FastPay's settlement timestamp.
- **AC2:** Given a rejection, when it is received, then the payment shows "rejected" with the reason and appears in the exception queue.
- **AC3:** Given duplicate or out-of-order messages, when they are processed, then the final status is correct and no duplicate settlement is recorded.
- **AC4:** Given an "outcome unknown" payment, when FastPay's status response is received, then the payment moves to the confirmed state.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S3.1
**Out of scope:** Automated repair of rejected payments; customer notifications.
**NFRs:** Message authenticity verified; status history is immutable.

---CANVAS-JSON: {"type":"data-model","title":"Data model: payment status events","content":{"mermaid":"erDiagram\n    PAYMENT_SUBMISSIONS {\n        uuid id PK\n        text payment_reference\n        text route\n        text idempotency_key UK\n        text external_reference\n        text outcome\n        timestamptz submitted_at\n    }\n    PAYMENT_STATUS_EVENTS {\n        uuid id PK\n        uuid payment_submission_id FK\n        text status\n        text reason_code\n        timestamptz occurred_at\n    }\n    PAYMENT_SUBMISSIONS ||--o{ PAYMENT_STATUS_EVENTS : has"}}---

### S3.3: Reconcile FastPay settlements
`stories/s3-3-reconcile-fastpay-settlements.md` | Complexity 2 | **Scope addition**

> ⚠️ **SCOPE NOTE:** This was not in the discovery MVP. It is necessary because certification assesses settlement reconciliation procedures. **Selected: 1, add to MVP scope.** The discovery approvers should ratify this.

**As an** FX Operations Analyst, **I want** bank records matched to FastPay settlement records, **so that** the corridor can be certified and the settlement data behind M1 is reliable.

**Acceptance criteria**
- **AC1:** Given matching records, when reconciliation runs, then each payment is marked matched by reference, amount and currency.
- **AC2:** Given a missing record or differing amount, when reconciliation runs, then a break shows the payment reference and difference.
- **AC3:** Given a completed run, when it is repeated on the same data, then no duplicate matches or breaks are created.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S1.1, S3.2
**Out of scope:** Automated ledger corrections; correspondent reconciliation changes.
**NFRs:** Auditable results; retention period to be confirmed.

---CANVAS-JSON: {"type":"data-model","title":"Data model: settlement reconciliation","content":{"mermaid":"erDiagram\n    PAYMENT_SUBMISSIONS {\n        uuid id PK\n        text payment_reference\n        text route\n        text idempotency_key UK\n        text external_reference\n        text outcome\n        timestamptz submitted_at\n    }\n    SETTLEMENT_RECONCILIATIONS {\n        uuid id PK\n        uuid payment_submission_id FK\n        text external_reference\n        date settlement_date\n        text result\n        numeric amount_difference\n        text currency\n    }\n    PAYMENT_SUBMISSIONS |o--o{ SETTLEMENT_RECONCILIATIONS : checked_by"}}---

### S3.4: Fall back automatically when FastPay is unavailable
`stories/s3-4-automatic-fallback.md` | Complexity 3 | MVP item 4

**As an** SME Business Owner, **I want** my payment to proceed when FastPay is unavailable, **so that** I can keep relying on the bank, supporting M2 (SME payment volume).

**Acceptance criteria**
- **AC1:** Given FastPay is the active route, when the first failed health check or submission signals unavailability, then new NZD/PHP payments route to the correspondent within 30 seconds without manual action.
- **AC2:** Given a payment FastPay has confirmed it did not accept, when fallback is active, then it is sent once to the correspondent.
- **AC3:** Given an "outcome unknown" payment, when fallback activates, then it is held and alerted to operations, and not sent to the correspondent until non-acceptance is confirmed.
- **AC4:** Given FastPay has passed the configured number of consecutive health checks, when recovery is declared, then new payments return to FastPay and those already sent to the correspondent stay there.

**Architecture constraints:** C2 applies. `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S2.2, S3.1, S3.2
**Out of scope:** Faster correspondent settlement; fallback for other corridors.
**NFRs:** 30-second activation; every switch logged and alerted.

### S3.5: Obtain FastPay certification
`stories/s3-5-obtain-certification.md` | Complexity 2 | MVP item 3

**As an** International Payments Engineer, **I want** FastPay to certify our integration, **so that** live payments can lawfully use the route that moves M1.

**Acceptance criteria**
- **AC1:** Given S3.1-S3.4 are complete, when evidence is submitted, then it covers API integration, reconciliation and exception handling, and FastPay acknowledges receipt.
- **AC2:** Given FastPay raises a finding, when it is resolved, then the fix, retest evidence and FastPay's closure are recorded.
- **AC3:** Given FastPay issues certification, when it is recorded, then the reference, date, certified version and conditions are stored and approved by the named gate owner.

**Architecture constraints:** `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S1.3, S3.1, S3.2, S3.3, S3.4; [External: FastPay technical assurance team]
**Out of scope:** Certification for INR or VND.
**NFRs:** Evidence retained for audit and free of live customer data.

### S3.6: Release NZD/PHP live volume through FastPay
`stories/s3-6-release-live-volume.md` | Complexity 2 | MVP item 3

**As an** SME Business Owner, **I want** the certified FastPay route enabled for my payments, **so that** I receive the settlement speed in M1 and have reason to send more through the bank (M2).

**Acceptance criteria**
- **AC1:** Given no approved certificate, when live activation is attempted, then it is blocked and zero payments are sent to FastPay.
- **AC2:** Given an approved certificate and a configured rollout percentage, when eligible payments are routed in pre-production, then only that share selects FastPay.
- **AC3:** Given a rollout is active, when an authorised engineer stops it, then new payments use the correspondent and submitted payments are not resent.
- **AC4:** Given the release checklist, when go-live approval is requested, then it is refused unless the certificate, production connectivity, fallback test and M1/M2 baselines are all recorded.

**Deferred by the platform gate:** First live settlement and the production fallback drill (D-03).
**Architecture constraints:** C1 and C2 apply. `C3: FastPay certification — this story's implementation scope falls within this regulated gate.`
**Dependencies:** S1.2, S2.2, S2.3, S3.4, S3.5, S4.1, S4.2
**Out of scope:** Marketing; merchant portal changes; other corridors.
**NFRs:** Named go-live approver; full activation audit trail.

---

## Epic 4: Corridor visibility
`epics/corridor-visibility.md` | **Slicing strategy:** Risk-first | **Guardrails:** Not assessed

**Goal:** Show operations where payments are and whether M1 is being achieved.

### S4.1: View in-flight payments by corridor
`stories/s4-1-in-flight-status.md` | Complexity 2 | MVP item 2

**As an** FX Operations Analyst, **I want** current payment status by corridor, **so that** I can act on delays before they affect M1.

**Acceptance criteria**
- **AC1:** Given in-flight payments in all 12 corridors, when I select a corridor, then I see each payment's status, route and time since submission.
- **AC2:** Given a new status event is recorded, when 60 seconds have passed, then the view shows it.
- **AC3:** Given a payment exceeds its corridor's delay threshold, when I open the view, then it is flagged as delayed.
- **AC4:** Given the correspondent provides no intermediate status, when I view that payment, then it shows the last known status and its timestamp.

The 60-second target is my proposed definition of "real-time"; operations should confirm it.

**Architecture constraints:** C3 does not apply, as this only reads internally recorded events.
**Dependencies:** S2.1, S3.2
**Out of scope:** Merchant portal visibility; new correspondent status feeds.
**NFRs:** Role-based access; masked account details; accessible internal interface.

---CANVAS-JSON: {"type":"data-model","title":"Data model: in-flight status (reuses S3.1 and S3.2 entities)","content":{"mermaid":"erDiagram\n    PAYMENT_SUBMISSIONS {\n        uuid id PK\n        text payment_reference\n        text route\n        text idempotency_key UK\n        text external_reference\n        text outcome\n        timestamptz submitted_at\n    }\n    PAYMENT_STATUS_EVENTS {\n        uuid id PK\n        uuid payment_submission_id FK\n        text status\n        text reason_code\n        timestamptz occurred_at\n    }\n    PAYMENT_SUBMISSIONS ||--o{ PAYMENT_STATUS_EVENTS : has"}}---

### S4.2: Report settlement latency and volume baselines
`stories/s4-2-latency-volume-baselines.md` | Complexity 2 | MVP item 2

**As an** FX Operations Analyst, **I want** daily NZD/PHP p95 latency and a pre-launch SME volume baseline, **so that** M1 and M2 can be measured credibly.

**Acceptance criteria**
- **AC1:** Given settled payments with known timestamps, when the daily report runs, then its p95 equals the independently calculated value under the approved business-hours definition.
- **AC2:** Given FastPay and fallback payments, when I view the report, then I see p95 overall and by route, plus the fallback percentage.
- **AC3:** Given 90 days of pre-launch data, when the baseline is generated, then SME international payment volume is recorded with its date range and segment definition.

**Architecture constraints:** C1 defines the target. C3 does not apply, as this story is reporting only.
**Dependencies:** S3.2; [External: monthly payments volume report]
**Out of scope:** Forecasting; attributing growth to individual campaigns.
**NFRs:** Aggregated output with no customer-identifying data.

**Data model:** Reads existing or S3.2 data; no new entity proposed.

---

## Step 4a: Regulated constraint propagation

C3 was checked against every story, not just at feature level.

| Decision | Stories | Rationale |
|---|---|---|
| **Triggers C3** | S1.2 | Creates the network path to FastPay |
| | S1.3, S3.5 | Own the certification process; included for traceability |
| | S2.1, S2.2, S2.3 | Build or alter the routing integration, including controls that could enable FastPay |
| | S3.1, S3.2, S3.3, S3.4 | Implement the assessed integration, exception, reconciliation and failover behaviour |
| | S3.6 | Releases live volume |
| **Excluded** | S1.1 | Documentation only |
| | S2.4 | Corridors do not use FastPay |
| | S4.1, S4.2 | Read-only internal reporting |

✅ **Constraints checked: 1 | Stories carrying C3: 11 | Exclusions to log: 4**

**Compliance question:** Discovery does not mention AML/CFT, sanctions screening, prescribed transaction reporting or privacy obligations. I have not invented constraints for these. Compliance should confirm that existing controls still operate on the FastPay route and on fallback.

## Step 5: Benefit coverage matrix

| Metric | Stories that move it | Coverage |
|---|---|---|
| M1: Settlement latency | Direct: S3.1, S3.6. Enabling: S1.1-S1.3, S2.1-S2.3, S3.2, S3.3, S3.5, S4.1, S4.2 | ✅ |
| M2: SME payment volume | Direct: S3.6. Supporting: S3.4. Measurement: S4.2 | ✅ |

> ⚠️ **STORY GAP: S2.4 has no metric linkage.** I kept it because MVP item 1 explicitly covers all 12 corridors. The metric owner should add a metric, such as routing-change lead time, or approve deferral. This must be resolved before S2.4 passes definition-of-ready.

**Metric definition issues**
- **M1:** "Business hours" needs a calendar, time zone, and start and stop events. New Zealand and the Philippines have different working hours and holidays.
- **M1:** I recommend including fallback payments in the headline p95, with a separate FastPay-only figure.
- **Outage indicator:** "Zero failures due to FastPay outage" is a discovery success indicator with no matching metric.

## Step 6: Scope accumulator

| Measure | Result |
|---|---|
| MVP items covered | 4 of 4 |
| Stories written | 15 |
| Scope additions | 1 (S3.3) |
| Deferred stories | 0 |
| Stories without metric linkage | 1 (S2.4) |
| Scope ratio | 3.75 |

⚠️ The ratio exceeds 1.5. **Selected: 3, the ratio is misleading.** The MVP items are broad, and 14 stories trace directly to them. S3.3 is the only genuine addition.

## Step 7: NFR profile
`nfr-profile.md` | Status: Draft, pending the confirmations below

| Area | Requirement |
|---|---|
| Performance | C1: p95 under 4 business hours; C2: fallback within 30 seconds; status visible within 60 seconds (proposed) |
| Integrity | No duplicate or lost payments across retries, fallback and cutover |
| Security | Encrypted transport, managed credentials, role-based access, two-person rule approval, masked data |
| Audit | Routing decisions, rule changes, fallback events, certification and activation |
| Data classification | Confidential (proposed) |
| Data residency and retention | Not defined; confirm for data sent to FastPay |
| Availability SLA | Not defined |
| Compliance | FastPay scheme rules, clause 7.3; others to be confirmed |

**Human sign-off is required before definition-of-ready** because the profile includes a named clause.

## Entries for `decisions.md`

| ID | Type | Decision | Revisit trigger |
|---|---|---|---|
| D-01 | DESIGN | Risk-first slicing | S1.1 changes the main risks |
| D-02 | SCOPE | Treat certification as C3; record trigger table and exclusions | Discovery approvers amend Constraints |
| D-03 | SCOPE | Defer ACs needing FastPay sandbox or production | Reinstate when each environment is available in the delivery context |
| D-04 | SCOPE | Add S3.3 to MVP | Discovery approvers reject it |
| D-05 | DESIGN | Hold unknown-outcome payments instead of sending them to fallback | S1.1 confirms a safe alternative |
| D-06 | SCOPE | Keep S2.4 without a metric, off the NZD/PHP critical path | Before S2.4 definition-of-ready |
| D-07 | DESIGN | Propose five new entities, pending a reuse check against the existing schema (ADR-026) | Before `/test-plan` |

The new entities are `routing_rules`, `routing_rule_changes`, `payment_submissions`, `payment_status_events` and `settlement_reconciliations`. Existing payment tables are left out of the diagrams because I could not verify their names.

## Pipeline state to apply

**Not written.** Merge this into the feature entry in `.github/pipeline-state.json`. Set `updatedAt` when applying it, and seed `guardrails[]` from the registry. The timing record was also not appended.

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "epics": [
    {
      "slug": "fastpay-readiness", "name": "FastPay readiness", "status": "not-started",
      "stories": [
        { "slug": "s1-1-confirm-fastpay-contract", "name": "Confirm the FastPay integration contract", "stage": "definition", "health": "green" },
        { "slug": "s1-2-fastpay-network-path", "name": "Establish the network path to FastPay", "stage": "definition", "health": "green" },
        { "slug": "s1-3-submit-certification-application", "name": "Submit the FastPay certification application", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "corridor-routing-engine", "name": "Corridor routing engine", "status": "not-started",
      "stories": [
        { "slug": "s2-1-routing-rules-engine", "name": "Evaluate routes programmatically for all 12 corridors", "stage": "definition", "health": "green" },
        { "slug": "s2-2-cutover-nzd-php", "name": "Cut NZD/PHP over to the routing engine", "stage": "definition", "health": "green" },
        { "slug": "s2-3-change-rules-without-deployment", "name": "Change routing rules without a deployment", "stage": "definition", "health": "green" },
        { "slug": "s2-4-cutover-remaining-corridors", "name": "Cut over the remaining 11 corridors", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "nzd-php-fastpay", "name": "NZD/PHP on FastPay", "status": "not-started",
      "stories": [
        { "slug": "s3-1-submit-fastpay-payment", "name": "Submit an NZD/PHP payment once through FastPay", "stage": "definition", "health": "green" },
        { "slug": "s3-2-fastpay-outcomes-exceptions", "name": "Process FastPay outcomes and exceptions", "stage": "definition", "health": "green" },
        { "slug": "s3-3-reconcile-fastpay-settlements", "name": "Reconcile FastPay settlements", "stage": "definition", "health": "green" },
        { "slug": "s3-4-automatic-fallback", "name": "Fall back automatically when FastPay is unavailable", "stage": "definition", "health": "green" },
        { "slug": "s3-5-obtain-certification", "name": "Obtain FastPay certification", "stage": "definition", "health": "green" },
        { "slug": "s3-6-release-live-volume", "name": "Release NZD/PHP live volume through FastPay", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "corridor-visibility", "name": "Corridor visibility", "status": "not-started",
      "stories": [
        { "slug": "s4-1-in-flight-status", "name": "View in-flight payments by corridor", "stage": "definition", "health": "green" },
        { "slug": "s4-2-latency-volume-baselines", "name": "Report settlement latency and volume baselines", "stage": "definition", "health": "green" }
      ]
    }
  ],
  "metrics": [
    {
      "id": "M1",
      "contributingStories": [
        "s1-1-confirm-fastpay-contract", "s1-2-fastpay-network-path", "s1-3-submit-certification-application",
        "s2-1-routing-rules-engine", "s2-2-cutover-nzd-php", "s2-3-change-rules-without-deployment",
        "s3-1-submit-fastpay-payment", "s3-2-fastpay-outcomes-exceptions", "s3-3-reconcile-fastpay-settlements",
        "s3-5-obtain-certification", "s3-6-release-live-volume", "s4-1-in-flight-status", "s4-2-latency-volume-baselines"
      ]
    },
    {
      "id": "M2",
      "contributingStories": ["s3-4-automatic-fallback", "s3-6-release-live-volume", "s4-2-latency-volume-baselines"]
    }
  ]
}
```

## Completion

**Definition content is complete; saving and the open confirmations remain.**

- **Complexity mix:** 1:1, 2:11, 3:3
- **Learning to capture:** Contractual gates can be buried in Background, so scan the whole discovery document, not just Constraints.
- **Estimate prompt:** Selected `skip`. Run `/estimate` once the external dates are known.

**Decisions needed from people**
1. **Mike Thompson and Anna Lee:** Ratify C3 as a constraint and S3.3 as MVP scope, and name the certification gate owner.
2. **Metric owner:** Define business hours for M1 and resolve the S2.4 metric gap.
3. **Compliance:** Confirm the AML/CFT, sanctions, reporting, privacy and retention requirements.
4. **Engineering:** Confirm the current status of the API review, network assessment and orchestration spike.

**Next step:** Run `/review`, starting with S1.1, S3.1 and S3.4, where the duplicate-payment risk is concentrated.