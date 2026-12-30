`/definition` isn't installed in this session, so it didn't run. I decomposed the artefact directly using the definition format. I have no file access here, so nothing is saved, `pipeline-state.json` isn't updated, and I couldn't check `architecture-guardrails.md`, reference materials or your repo. I left out the diagrams for the same reason.

**Status: draft, pending the decisions at the end.**

## Main finding: a go-live gate is missing from Constraints

The Background section says FastPay scheme rules, **clause 7.3**, prohibit live transaction volume until FastPay certifies the routing integration. Certification takes about 4-8 weeks from application. It isn't in Constraints, MVP Scope or Assumptions.

I've treated it as constraint **C3**, given it its own story (S2.5), and added it to every story that triggers it. I recommend adding it to the discovery Constraints section too.

| ID | Constraint |
|---|---|
| C1 | NZD/PHP settles within 4 business hours at p95 |
| C2 | Fallback activates within 30 seconds of FastPay availability failure |
| **C3** | **No live volume through FastPay before certification (clause 7.3)** |

## Structure

**Slicing strategy (provisional): risk-first.** The largest risks are external: certification, API idempotency and network connectivity.

| Epic | Stories | Goal |
|---|---|---|
| E1: Routing engine | S1.1-S1.3 | Replace static configuration for 12 corridors |
| E2: NZD/PHP via FastPay | S2.1-S2.6 | Certified same-day corridor with fallback |
| E3: Corridor visibility | S3.1-S3.2 | In-flight status and M1 measurement |

Complexity runs from 1 (low) to 3 (high).

## Epic 1: Routing engine

### S1.1: Route payments through a programmatic rules engine
**As an** International Payments Engineer, **I want** the orchestration layer to get routes from a rules engine, **so that** NZD/PHP can be directed to FastPay, enabling M1.

- **AC1:** Given a rule exists for a corridor, when a payment is submitted, then it goes to that rule's gateway and the rule version is recorded.
- **AC2:** Given no valid rule exists, when a payment is submitted, then it is held, not sent, and an alert is raised.
- **AC3:** Given FastPay is not recorded as certified, when a live payment is evaluated, then the engine does not select FastPay.

**Out of scope:** FX rate calculation; cost-based route optimisation.
**Architecture constraints:** C3. Extend the existing orchestration layer.
**NFRs:** Routing decisions are auditable; latency target to be set.
**Dependencies:** Orchestration technical spike. **Complexity:** 3

### S1.2: Change routing rules without a deployment
**As an** International Payments Engineer, **I want** to change rules without a deployment window, **so that** NZD/PHP routing can be adjusted quickly to protect M1.

- **AC1:** Given an approved rule change, when it is activated, then new payments use it without a deployment.
- **AC2:** Given an active rule, when the engineer rolls it back, then new payments use the previous version.
- **AC3:** Given any rule change, when it is activated, then author, approver, time and before/after values are recorded.
- **AC4:** Given certification is not recorded, when someone tries to activate a live FastPay rule, then activation is rejected with the reason shown.

**Out of scope:** Rule editing by non-engineering users.
**Architecture constraints:** C3. Without AC4, a rule change could bypass the contractual gate.
**NFRs:** Role-based access; separate author and approver (proposed control).
**Dependencies:** S1.1. **Complexity:** 2

### S1.3: Migrate all 12 corridors from static configuration
*Migration story: use `migration-story.md` if you confirm.*

**As an** International Payments Engineer, **I want** all 12 corridors moved to the engine, **so that** static files can be retired. **Metric link:** M1 for NZD/PHP only.

- **AC1:** Given the same payment inputs, when both routing methods are run in parallel, then their routes match for all 12 corridors.
- **AC2:** Given a mismatch, when it is detected, then that corridor's cutover is blocked and the difference is reported.
- **AC3:** Given a corridor has been cut over, when rollback is triggered, then new payments use static configuration again.
- **AC4:** Given NZD/PHP is cut over, when a payment is routed, then it still uses the existing correspondent.

**Out of scope:** Changing any corridor's gateway.
**Architecture constraints:** None identified. C3 is not triggered because NZD/PHP stays on the correspondent.
**NFRs:** No lost or duplicated payments during cutover.
**Dependencies:** S1.1, S1.2. **Complexity:** 2

## Epic 2: NZD/PHP via FastPay

### S2.1: Submit NZD/PHP payments to FastPay safely
**As an** SME Business Owner, **I want** my NZD/PHP payment submitted through FastPay, **so that** my supplier is paid the same day (M1).

- **AC1:** Given a valid payment in the FastPay test environment, when it is submitted, then FastPay's acceptance and reference are stored.
- **AC2:** Given a network failure during submission, when the request is retried, then only one payment exists at FastPay.
- **AC3:** Given an invalid payment, when validation runs, then it is not sent and the reason is recorded.

**Out of scope:** Live traffic (S2.6); NZD/INR and NZD/VND.
**Architecture constraints:** C1, C3.
**NFRs:** Encrypted transport; managed credentials; no sensitive payment data in logs.
**Dependencies:** S1.1; API spec review; test environment access. **Complexity:** 3

### S2.2: Reconcile FastPay settlements
**As an** FX Operations Analyst, **I want** FastPay settlements reconciled with our records, **so that** settlement times are trustworthy (M1) and certification evidence exists.

- **AC1:** Given matching records, when reconciliation runs, then the payments are marked reconciled.
- **AC2:** Given a missing, duplicate or mismatched record, when reconciliation runs, then a categorised exception is created.
- **AC3:** Given a completed run, when the analyst opens its report, then matched and unmatched counts and values are shown.

**Out of scope:** Reconciliation changes for other corridors.
**Architecture constraints:** C3 (named certification area).
**NFRs:** Reconciliation audit trail; retention period to be confirmed.
**Dependencies:** S2.1. **Complexity:** 2

> ⚠️ **Scope note:** Not explicit in MVP scope, but certification covers it.

### S2.3: Handle FastPay rejections and uncertain outcomes
**As an** FX Operations Analyst, **I want** failed or uncertain payments classified and surfaced, **so that** they are resolved before breaching the settlement target (M1).

- **AC1:** Given FastPay rejects a payment, when the response arrives, then the payment is marked rejected with the reason.
- **AC2:** Given a submission times out, when no outcome is known, then the payment is marked "outcome unknown" and a status enquiry is made.
- **AC3:** Given a payment is "outcome unknown", when rerouting is attempted, then it is blocked until non-acceptance is confirmed.

**Out of scope:** Automated customer refunds or notifications.
**Architecture constraints:** C3 (named certification area).
**NFRs:** All state transitions are auditable.
**Dependencies:** S2.1. **Complexity:** 3

> ⚠️ **Scope note:** Not explicit in MVP scope, but certification covers it.

### S2.4: Fall back automatically to the correspondent
**As an** SME Business Owner, **I want** my payment to proceed when FastPay is down, **so that** I can rely on the bank for supplier payments (M2).

- **AC1:** Given FastPay meets the agreed unavailability definition, when the failure begins, then new NZD/PHP payments route to the correspondent within 30 seconds.
- **AC2:** Given a payment FastPay has accepted or whose outcome is unknown, when fallback activates, then it is not sent to the correspondent.
- **AC3:** Given FastPay meets the agreed recovery criteria, when routing resumes, then new payments use FastPay only if certification is recorded.
- **AC4:** Given fallback activates or ends, when the state changes, then operations are alerted and the event is recorded.

**Out of scope:** Fallback for other corridors; faster correspondent settlement.
**Architecture constraints:** C2, C3.
**NFRs:** 30-second activation, including detection time.
**Dependencies:** S1.1, S2.1, S2.3. **Complexity:** 3

### S2.5: Obtain FastPay scheme certification
**As an** International Payments Engineer, **I want** FastPay to certify our integration, **so that** we can lawfully route live NZD/PHP volume under our agreement (M1).

- **AC1:** Given FastPay's entry requirements are met, when the application is submitted, then its date, reference and named bank owner are recorded.
- **AC2:** Given the assessment is under way, when evidence is requested, then evidence for API correctness, reconciliation and exception handling is supplied and logged.
- **AC3:** Given FastPay raises a finding, when it is logged, then it has an owner and remains open until FastPay accepts the resolution.
- **AC4:** Given FastPay issues written certification, when it is recorded, then its scope, date and conditions are stored and the FastPay route becomes eligible for activation.

**Out of scope:** Certification for NZD/INR and NZD/VND.
**Architecture constraints:** C3.
**NFRs:** Certification evidence retained.
**Dependencies:** S2.1-S2.3 for assessment evidence; S2.4 if FastPay includes fallback. **Complexity:** 2, with high external uncertainty

> **Schedule risk:** Confirm entry requirements now. If FastPay accepts applications before the build is finished, applying early could take the 4-8 weeks off the critical path.

### S2.6: Activate NZD/PHP on FastPay in production
**As an** SME Business Owner, **I want** my live NZD/PHP payments settled through FastPay, **so that** suppliers are paid the same day (M1, M2).

- **AC1:** Given written certification is not recorded, when activation is attempted, then it is blocked.
- **AC2:** Given certification is recorded and production connectivity is verified, when activation is approved, then a configured share of live payments routes to FastPay.
- **AC3:** Given live routing is active, when the engineer disables it, then new payments route to the correspondent.
- **AC4:** Given a controlled production test, when FastPay unavailability is simulated, then fallback meets C2 without duplicate payments.

**Out of scope:** Marketing; merchant portal changes.
**Architecture constraints:** C1, C2, **C3 (hard go-live gate)**.
**NFRs:** Named go-live approver; tested rollback.
**Dependencies:** S1.3, S2.1-S2.5, S3.2; DMZ connectivity. **Complexity:** 2

## Epic 3: Corridor visibility

### S3.1: View in-flight payment status by corridor
**As an** FX Operations Analyst, **I want** current payment status by corridor, **so that** I can act on delayed payments before they affect M1.

- **AC1:** Given in-flight payments, when the analyst selects a corridor, then each payment's status, gateway and time in status are shown.
- **AC2:** Given a payment changes status, when the event is received, then the view updates within the agreed freshness target.
- **AC3:** Given a payment exceeds its corridor's time threshold, when the view updates, then it is flagged as delayed.
- **AC4:** Given a gateway's status feed is stale, when the analyst views it, then the last update time and a warning are shown.

**Out of scope:** Merchant portal visibility.
**Architecture constraints:** None identified.
**NFRs:** Role-based access; freshness target to be set.
**Dependencies:** S1.1; S2.1 for FastPay statuses. **Complexity:** 2

### S3.2: Measure NZD/PHP settlement latency
**As an** FX Operations Analyst, **I want** daily p95 settlement time for NZD/PHP, **so that** we can tell whether M1 is met.

- **AC1:** Given completed payments, when the daily calculation runs, then p95 is shown in business hours using the agreed calendar.
- **AC2:** Given payments used different gateways, when results are viewed, then overall, FastPay and correspondent figures are shown separately.
- **AC3:** Given a payment lacks a valid timestamp, when the calculation runs, then it is excluded and counted as a data-quality exception.

**Out of scope:** M2 reporting, which uses the monthly volume report.
**Architecture constraints:** C1.
**NFRs:** Consistent, time-zone-aware timestamps.
**Dependencies:** S2.1. **Complexity:** 1

## Checks

**C3 propagation**

| Result | Stories | Reason |
|---|---|---|
| Triggered | S1.1, S1.2 | Can select or enable the live route |
| Triggered | S2.1-S2.4 | Build the integration, or control live routing to it |
| Triggered | S2.5, S2.6 | Obtain certification, or depend on it |
| Not triggered | S1.3, S3.1, S3.2 | No live FastPay routing |

**Metric coverage**

| Metric | Stories |
|---|---|
| M1 | S1.1, S1.2, S1.3 (NZD/PHP only), S2.1-S2.3, S2.5, S2.6, S3.1, S3.2 |
| M2 | S2.4, S2.6 |

- **Metric gap:** Migrating the other 11 corridors moves neither metric. Consider one for routing change lead time.
- **Metric gap:** "Zero payment failures due to FastPay outage" is a success indicator with no metric.

**Scope:** There are 11 stories for 4 MVP items (2.75x), and all 4 items are covered. Most of the ratio comes from splitting large items. The additions to approve are S2.2, S2.3 and S2.5, all driven by certification.

**Draft NFR profile**

| Area | Position |
|---|---|
| Performance | C1 and C2; routing latency and status freshness undefined |
| Security | Encryption, access control, audit trail |
| Data classification, residency, availability SLA | Not defined |
| Compliance | FastPay clause 7.3, needing human sign-off before definition-of-ready; confirm whether AML/CFT and sanctions screening are affected by the new route |

## Open risks

- **Idempotency is unconfirmed.** If FastPay doesn't support it, S2.1 AC2 and the duplicate-payment protections need redesign.
- **Test environment access isn't mentioned.** Without it, the FastPay ACs in S2.1-S2.4 can't be verified and should be deferred.
- **Fallback conflicts with M1.** Correspondent payments take 3 business days, so if more than 5% of payments fall back, overall p95 will probably miss the target.
- **Recertification is unclear.** Ask FastPay whether later routing or integration changes require it.

## Decisions needed

1. **Slicing:** Is risk-first right, or do you prefer vertical slice, walking skeleton or user journey?
2. **C3:** Shall I treat clause 7.3 as a formal discovery constraint, and is the trigger table correct?
3. **Scope:** Do you approve S2.2, S2.3 and S2.5 as MVP additions?
4. **Other 11 corridors:** Add a metric, defer their migration, or accept the gap?
5. **M1:** Does the target cover all NZD/PHP payments, or only those sent through FastPay?
6. **S1.3:** Should it use the migration story template?

Once these are settled, the stories are ready for review. The first actions are to **confirm FastPay's certification entry requirements, idempotency support and test environment access**.