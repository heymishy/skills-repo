# Definition: NZD/PHP corridor via FastPay

**Three things need your attention:**

1. **Scheme certification blocks go-live but is missing from MVP scope and Constraints.** Clause 7.3 appears only under Background. I treat it as regulated constraint C3, propagate it to the stories it affects, and add stories for it.
2. **Fallback can cause duplicate payments.** If FastPay times out after accepting a payment, rerouting it to the correspondent pays the supplier twice. Idempotency is still unconfirmed, so the stories hold payments with unknown outcomes instead of rerouting them.
3. **The discovery changes need approval** from Mike Thompson and Anna Lee. I have not amended or approved anything.

No tools are available here, so nothing has been saved. All artefacts are inline.

## Choices made (nobody can reply, so I took the recommended option)

| Decision | Choice |
|---|---|
| Slicing strategy | **4, Risk-first.** Idempotency, connectivity and certification could each stop delivery. |
| Epics | Three |
| Scope additions | Option 1, add to MVP (**pending approval**) |
| Corridor migration story | Use the migration story format. The template was not available, so its layout is approximated. |
| Scope drift | Option 1, intentional growth (**pending approval**) |

**Architecture guardrails:** `architecture-guardrails.md` could not be read, so no guardrail check was run. Domain tags are omitted because `standards/index.yml` could not be read either.

**Constraints applied**
- **C1:** NZD/PHP settlement within 4 business hours at p95.
- **C2:** Fallback activates automatically within 30 seconds of FastPay availability failure.
- **C3:** FastPay scheme certification before any live transaction goes through the gateway (clause 7.3, about 4–8 weeks from application).

---

## Epics

### Epic 1: De-risk FastPay (`fastpay-derisk`)
**Slicing strategy:** Risk-first
**Goal:** Resolve the unknowns and start the external lead times.
**Stories:** S1.1–S1.3

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Payment orchestration] --> ENGINE[Routing engine]\n    ENGINE --> RULES[Corridor rules store]\n    ENGINE --> FALLBACK[Availability and fallback control]\n    FALLBACK --> FASTPAY[FastPay adapter]\n    FALLBACK --> CORR[Correspondent adapter]\n    FASTPAY --> STATUS[Payment status tracker]\n    CORR --> STATUS\n    FASTPAY --> EXC[Exception handling]\n    STATUS --> RECON[Settlement reconciliation]"}}---

*Module names are logical placeholders, as no codebase was available.*

### Epic 2: Routing engine and visibility (`routing-and-visibility`)
**Slicing strategy:** Risk-first
**Goal:** Replace static routing for all 12 corridors and show in-flight status.
**Stories:** S2.1–S2.3

### Epic 3: NZD/PHP live on FastPay (`nzd-php-live`)
**Slicing strategy:** Risk-first
**Goal:** Deliver same-day settlement safely, then certify and go live.
**Stories:** S3.1–S3.5

---

## Stories

### S1.1 `fastpay-api-behaviour-spike`
**As an** International Payments Engineer, **I want** FastPay's retry and status behaviour confirmed, **so that** we can meet M1 without risking duplicate payments.
- **AC1:** Given the FastPay API specification, when the review is complete, then a written finding states whether submission is idempotent, which key is used and how long it is honoured.
- **AC2:** Given a submission that times out, when the finding is reviewed, then it states how to establish whether FastPay accepted it.
- **AC3:** Given the existing orchestration layer, when the technical spike is complete, then a decision record states whether it can call a routing engine without a rewrite.

**Out of scope:** Production integration code.
**Architecture constraints:** C2 (findings must define what counts as an availability failure).
**Dependencies:** None. **NFRs:** None beyond the above. **Complexity:** 2

### S1.2 `fastpay-network-connectivity`
**As an** International Payments Engineer, **I want** a secured path from the DMZ to FastPay, **so that** NZD/PHP payments can settle within the M1 target.
- **AC1:** Given the network team's assessment, when it is complete, then a dated delivery plan for production connectivity is recorded with a named owner.
- **AC2:** Given the approved network design, when security review is complete, then it records the permitted endpoints, authentication and encryption in transit.
- **AC3:** Given FastPay connection details, when the configuration change is reviewed, then only the approved endpoints are permitted.

**Deferred:** Live connectivity checks against sandbox and production, until access is confirmed.
**Out of scope:** Payment submission logic.
**Architecture constraints:** C3 (this network path is part of the certified integration; no live transactions before certification).
**Dependencies:** None. **NFRs:** Encryption in transit. **Complexity:** 2

### S1.3 `fastpay-certification-application`
**As an** International Payments Engineer, **I want** the certification application submitted with an agreed evidence list, **so that** certification does not delay the start of M1 and M2 benefits.
- **AC1:** Given the scheme rules, when the evidence plan is written, then it maps API integration, reconciliation and exception handling to named stories and owners.
- **AC2:** Given FastPay's entry requirements are met, when the application is submitted, then the submission date and FastPay's acknowledgement are recorded.
- **AC3:** Given the acknowledgement, when the delivery plan is updated, then it shows certification (4–8 weeks) as a predecessor of go-live.

**Out of scope:** Passing certification (S3.5).
**Architecture constraints:** None. This is scheme engagement and does not itself trigger C3.
**Dependencies:** S1.1. **NFRs:** None. **Complexity:** 1

### S2.1 `corridor-routing-engine`
**As an** International Payments Engineer, **I want** corridor routing driven by managed rules, **so that** NZD/PHP can be moved to FastPay to meet M1 without a deployment window.
- **AC1:** Given an active rule for a corridor, when a payment for it is routed, then the rule's provider is selected.
- **AC2:** Given an authorised rule change, when it is activated, then subsequent payments follow it without a deployment.
- **AC3:** Given no valid rule exists, when a payment is routed, then it is held and an alert is raised.
- **AC4:** Given any rule change, when the audit log is inspected, then it shows who changed what and when.

**Out of scope:** A rule editing UI, and FX rate calculation.
**Architecture constraints:** C3 (the engine routes to the gateway, so FastPay rules stay disabled in production until certification). C1 (routing must allow settlement within 4 business hours).
**Dependencies:** S1.1. **NFRs:** Audit trail and access control on rule changes. **Complexity:** 3

### S2.2 `corridor-rules-migration` (migration story)
**As an** International Payments Engineer, **I want** all 12 corridors moved from static files to the engine, **so that** NZD/PHP can switch provider for M1 without disrupting other corridors.
- **AC1:** Given the same representative payments for all 12 corridors, when both routing methods are compared, then the selected routes match in every case.
- **AC2:** Given a corridor is cut over, when its next payment is routed, then the engine's rule is used.
- **AC3:** Given a cut-over corridor, when rollback is invoked, then static routing resumes without a deployment.

**Out of scope:** Changing any corridor's provider.
**Architecture constraints:** C3 (migrating NZD/PHP must not enable live FastPay routing).
**Dependencies:** S2.1. **NFRs:** No lost or duplicated payments during cutover. **Complexity:** 2

### S2.3 `in-flight-payment-status`
**As an** FX Operations Analyst, **I want** current status for in-flight payments by corridor, **so that** delays threatening M1 are seen and acted on.
- **AC1:** Given payments are in flight, when I query a corridor, then each shows its provider, status and time since submission.
- **AC2:** Given a status event is received, when I query within 60 seconds, then the new status is shown (proposed threshold, please confirm).
- **AC3:** Given an NZD/PHP payment passes an agreed warning age below 4 business hours, when it is still incomplete, then it is flagged.
- **AC4:** Given completed payments, when the daily latency report runs, then it gives p95 NZD/PHP settlement time, including fallback payments.

**Out of scope:** Merchant portal visibility.
**Architecture constraints:** C1. C3 (FastPay status ingestion is part of the certified integration).
**Dependencies:** S2.1. **NFRs:** Role-based access. **Complexity:** 2

### S3.1 `fastpay-payment-submission`
**As an** SME Business Owner, **I want** my NZD/PHP supplier payment sent through FastPay, **so that** it settles the same day (M1) and I keep using the bank (M2).
- **AC1:** Given a FastPay test double and an active FastPay rule, when a valid payment is routed, then one submission is sent with a unique payment reference.
- **AC2:** Given a submission is retried, when the test double receives it, then it carries the same reference and only one payment is recorded.
- **AC3:** Given FastPay confirms settlement, when the confirmation is processed, then the payment is marked complete with a timestamp.

**Deferred:** Sandbox conformance and measured p95 settlement, until sandbox and live access exist.
**Out of scope:** NZD/INR, NZD/VND, and FX rate changes.
**Architecture constraints:** C1. C3 (no live submission before certification).
**Dependencies:** S1.1, S1.2, S2.1. **NFRs:** Idempotency, encryption, audit trail. Existing payment screening controls must be confirmed to apply. **Complexity:** 3

### S3.2 `automatic-correspondent-fallback`
**As an** SME Business Owner, **I want** my payment to proceed when FastPay is unavailable, **so that** an outage does not fail it and drive me to a competitor (M2).
- **AC1:** Given FastPay becomes unavailable in a test, when 30 seconds have elapsed from failure onset, then new NZD/PHP payments route to the correspondent without manual action.
- **AC2:** Given FastPay is known not to have accepted a payment, when fallback is active, then it is sent once to the correspondent.
- **AC3:** Given a payment's FastPay outcome is unknown, when fallback activates, then it is held for resolution and is not sent to the correspondent.
- **AC4:** Given FastPay recovers, when the agreed health criteria are met, then new payments return to FastPay and the switch is logged.

**Out of scope:** Fallback for other corridors.
**Architecture constraints:** C2. C3 (fallback is part of the routing integration's exception handling).
**Dependencies:** S3.1. **NFRs:** Alert on every activation. **Complexity:** 3

### S3.3 `fastpay-exception-handling`
**As an** FX Operations Analyst, **I want** rejected, returned and unresolved payments queued with reasons, **so that** they are resolved quickly and do not erode M1.
- **AC1:** Given FastPay rejects a payment, when the response is processed, then it appears in the exception queue with the reason.
- **AC2:** Given a payment has an unknown outcome, when a later status enquiry resolves it, then its record shows the result.
- **AC3:** Given an unresolved payment passes the agreed age, when the threshold is reached, then an alert is raised.
- **AC4:** Given an analyst resolves an exception, when the audit log is inspected, then the action and analyst are recorded.

**Out of scope:** Customer-facing dispute handling.
**Architecture constraints:** C1. C3 (certification assesses exception handling).
**Dependencies:** S3.1, S2.3. **NFRs:** Audit trail. **Complexity:** 2

### S3.4 `fastpay-settlement-reconciliation`
**As an** FX Operations Analyst, **I want** FastPay settlements reconciled against our records, **so that** M1 is measured on confirmed settlements.
- **AC1:** Given a sample settlement file or feed, when reconciliation runs, then matching payments are marked reconciled.
- **AC2:** Given a missing, extra or mismatched item, when reconciliation runs, then it is reported as a break with its reason.
- **AC3:** Given the same input is processed twice, when results are inspected, then no duplicate entries exist.

**Out of scope:** Correspondent reconciliation changes.
**Architecture constraints:** C3 (certification assesses reconciliation procedures).
**Dependencies:** S3.1. **NFRs:** Retention per bank policy (period to be confirmed). **Complexity:** 2

### S3.5 `fastpay-certification-and-go-live`
**As an** SME Business Owner, **I want** same-day NZD/PHP payments switched on once certified, **so that** I get faster settlement (M1) and send more through the bank (M2).
- **AC1:** Given no recorded certification, when anyone attempts to enable the production FastPay rule, then activation is refused.
- **AC2:** Given FastPay's assessment is complete, when the go-live record is reviewed, then it contains written certification for API integration, reconciliation and exception handling.
- **AC3:** Given certification and production connectivity are confirmed, when the rule is enabled, then the approver and time are recorded.
- **AC4:** Given fallback has been exercised in an approved production test after certification, when results are reviewed, then activation within 30 seconds is evidenced.

**Out of scope:** Additional corridors.
**Architecture constraints:** C1, C2, C3 (hard gate).
**Dependencies:** S1.2, S1.3, S2.2, S2.3, S3.2, S3.3, S3.4. **NFRs:** Segregation of duties on activation. **Complexity:** 2

---

## Regulated constraint check (Step 4a)

| Constraint | Triggering stories | Excluded |
|---|---|---|
| C3 certification | S1.2, S2.1, S2.2, S2.3, S3.1–S3.5 | S1.1 (analysis only), S1.3 (scheme engagement) |

✅ C3 appears in the Architecture Constraints of all 9 triggering stories.

## Benefit coverage

| Metric | Stories that move or enable it |
|---|---|
| M1 settlement latency | S1.1, S1.2, S1.3, S2.1, S2.2, S2.3, S3.1, S3.3, S3.4, S3.5 |
| M2 SME volume (+10%) | S1.3, S3.1, S3.2, S3.5 |

There are no unlinked stories or uncovered metrics, though several links are enabling rather than direct. Gaps in the benefit-metric artefact:
- **Fallback has no metric.** I suggest adding M3: zero NZD/PHP payment failures caused by FastPay outage.
- **Fallback affects M1.** Correspondent payments take 3 days. If more than 5% of payments use fallback or are otherwise late, the p95 target is missed.
- **Definitions are missing.** "Business hours" (and time zone) and the M2 volume measure (count or value) need to be fixed.

## Scope accumulator

- **MVP items:** 4, all covered (1: S2.1, S2.2. 2: S2.3. 3: S1.1, S1.2, S3.1. 4: S3.2)
- **Stories:** 11, a ratio of 2.75
- **Additions beyond written MVP:** S1.3 and S3.5 (certification), S3.3 (exceptions), S3.4 (reconciliation)
- **Deferred stories:** none

⚠️ **Scope drift detected.** I assess it as necessary growth, because certification covers these areas and go-live depends on it. Proposed discovery amendment:
- Add MVP item 5: "FastPay certification, including settlement reconciliation and exception handling."
- Add C3 to Constraints.

## NFR profile

| Area | Requirement |
|---|---|
| Performance | C1; C2; status freshness of 60 seconds (proposed) |
| Security | Encryption in transit, access control, audit trail, segregation of duties |
| Data classification | Confidential (proposed) |
| Data residency | Not defined in discovery |
| Availability SLA | Not defined |
| Compliance | FastPay scheme rules, clause 7.3 (**human sign-off required before DoR**) |

**To confirm with Compliance:** discovery does not mention AML or sanctions screening, or data privacy for cross-border transfers.

## Decisions to log
- **SCOPE:** Add certification, reconciliation and exception handling (pending approval).
- **SCOPE:** Defer sandbox and production ACs in S1.2 and S3.1. Revisit when access is confirmed. S3.5's production checks must wait for certification and connectivity.
- **DESIGN:** Never reroute a payment with an unknown FastPay outcome.

**Data model diagrams:** omitted for S2.1, S2.3, S3.3 and S3.4. No migration files were available, so table and column names could not be matched.

**Check current status:** discovery was approved on 2026-04-12. Confirm whether the API review, network assessment and certification application have progressed since.

## State update (not written)

Apply to the feature in `.github/pipeline-state.json`, setting `updatedAt` when applied:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    {"id": "M1", "contributingStories": ["fastpay-api-behaviour-spike","fastpay-network-connectivity","fastpay-certification-application","corridor-routing-engine","corridor-rules-migration","in-flight-payment-status","fastpay-payment-submission","fastpay-exception-handling","fastpay-settlement-reconciliation","fastpay-certification-and-go-live"]},
    {"id": "M2", "contributingStories": ["fastpay-certification-application","fastpay-payment-submission","automatic-correspondent-fallback","fastpay-certification-and-go-live"]}
  ],
  "epics": [
    {"slug":"fastpay-derisk","name":"De-risk FastPay","status":"not-started","stories":[
      {"slug":"fastpay-api-behaviour-spike","name":"FastPay API behaviour spike","stage":"definition","health":"green"},
      {"slug":"fastpay-network-connectivity","name":"FastPay network connectivity","stage":"definition","health":"green"},
      {"slug":"fastpay-certification-application","name":"Certification application","stage":"definition","health":"green"}]},
    {"slug":"routing-and-visibility","name":"Routing engine and visibility","status":"not-started","stories":[
      {"slug":"corridor-routing-engine","name":"Corridor routing engine","stage":"definition","health":"green"},
      {"slug":"corridor-rules-migration","name":"Corridor rules migration","stage":"definition","health":"green"},
      {"slug":"in-flight-payment-status","name":"In-flight payment status","stage":"definition","health":"green"}]},
    {"slug":"nzd-php-live","name":"NZD/PHP live on FastPay","status":"not-started","stories":[
      {"slug":"fastpay-payment-submission","name":"FastPay payment submission","stage":"definition","health":"green"},
      {"slug":"automatic-correspondent-fallback","name":"Automatic correspondent fallback","stage":"definition","health":"green"},
      {"slug":"fastpay-exception-handling","name":"Exception handling","stage":"definition","health":"green"},
      {"slug":"fastpay-settlement-reconciliation","name":"Settlement reconciliation","stage":"definition","health":"green"},
      {"slug":"fastpay-certification-and-go-live","name":"Certification and go-live","stage":"definition","health":"green"}]}
  ]
}
```

The timing record and capture log were also not written.

**Definition drafted:** 3 epics and 11 stories (complexity 1: one, 2: seven, 3: three). Learnings and `/estimate` are skipped. Next is `/review`, after the scope amendment is approved.