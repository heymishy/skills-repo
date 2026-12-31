# Definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Feature slug:** `nzd-php-fastpay-corridor`

## Read these first

1. **FastPay certification is a hard go-live gate (clause 7.3).** It appears in Background, not in Constraints. I have treated it as regulated constraint **C-CERT** and applied it story by story.
2. **The schedule risk is external.** Certification takes about 4–8 weeks from application, and network connectivity may take up to 3 months. The discovery does not say whether one must finish before the other can start.
3. **Fallback can cause duplicate payments.** If FastPay times out after accepting a payment, rerouting it to the correspondent pays the supplier twice. Story 2.3 holds such payments instead of rerouting them. Approvers need to confirm this reading of the 30-second constraint.
4. **The discovery may be stale.** It was approved on 2026-04-12. Check whether the week 2 API review, network assessment and orchestration spike have happened.

## Entry check, constraints and choices

- **Entry condition:** met. Discovery is Approved, and M1 and M2 have targets.
- **Not available to this run:** reference materials, `architecture-guardrails.md`, standards index, templates, migration files. I had no file access.
  - ⚠️ Architecture guardrails were not checked, and no domain tags are set.
  - Story layouts follow the skill's rules rather than the template files.
- **Slicing strategy:** **4, risk-first.** The biggest unknowns are certification, FastPay API behaviour, connectivity and whether orchestration can be extended.
- **Epic grouping (recommended option taken):** three epics, listed below.

**Regulated constraint**
- **C-CERT:** FastPay scheme certification of the routing integration is required before any live NZD/PHP volume goes through the FastPay gateway (clause 7.3). It is a third-party process gate.

**Line carried into triggering stories as "C-CERT applies":**
> C-CERT: this story's implementation falls within FastPay scheme certification (clause 7.3). No live transaction volume may be routed through the FastPay gateway until certification is granted.

---

## Epics

### `epics/e1-fastpay-integration.md`: FastPay integration and certification
- **Goal:** a certified, reconcilable NZD/PHP FastPay integration.
- **Slicing strategy:** risk-first
- **Stories:** 1.1–1.5
- **Guardrails:** not available

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design (logical components)","content":{"mermaid":"flowchart LR\n    ORCH[Payment orchestration] --> ENGINE[Routing rules engine]\n    ENGINE --> RULES[(Corridor rules)]\n    ENGINE --> FP[FastPay adapter]\n    ENGINE --> CORR[Existing correspondent path]\n    HEALTH[Availability monitor] --> ENGINE\n    FP --> EXC[Exception handling]\n    FP --> STATUS[(Payment status)]\n    CORR --> STATUS\n    RECON[Reconciliation] --> STATUS\n    OPS[Operations status view] --> STATUS"}}---

### `epics/e2-routing-and-fallback.md`: Routing engine and fallback
- **Goal:** programmatic routing for all 12 corridors, with safe automatic fallback.
- **Slicing strategy:** risk-first
- **Stories:** 2.1–2.3

### `epics/e3-payment-visibility.md`: In-flight payment visibility
- **Goal:** operations can see payment status and settlement latency by corridor.
- **Slicing strategy:** risk-first
- **Stories:** 3.1–3.2

**Build order:** 1.1 → 2.1 → 1.2 → 1.3 → 2.3 → 3.1 → 1.4 → 1.5. Stories 2.2 and 3.2 can run in parallel once their dependencies are done.

---

## Stories

### 1.1 `s1-1-certification-application`
**As an** International Payments Engineer, **I want** the certification application submitted and its test scope agreed, **so that** the go-live that starts M1 is not held up by late discovery of requirements.

**Acceptance criteria**
1. Given the scheme membership rules, when the application is submitted, then the submission date and FastPay's acknowledgement are recorded.
2. Given FastPay's response, when the scope is recorded, then each test requirement for API integration, reconciliation and exception handling is mapped to a story or listed as a gap.
3. Given the agreed process, when the plan is published, then it states the entry prerequisites (including test environment and connectivity), the expected duration and a named bank owner.

- **Out of scope:** building the integration; passing certification (1.5).
- **Architecture constraints:** none. This is vendor engagement only, so it does not trigger C-CERT.
- **NFRs:** none.
- **Dependencies:** `[External: FastPay technical assurance team]`
- **Complexity:** 1
- ⚠️ Scope addition.

### 1.2 `s1-2-fastpay-payment-submission`
**As an** SME Business Owner, **I want** my NZD/PHP supplier payment submitted through FastPay, **so that** it can settle within 4 business hours (M1).

**Acceptance criteria** (verified against a FastPay stub built from the API specification)
1. Given an NZD/PHP payment routed to FastPay, when it is submitted, then the stub receives one request that conforms to the specification and carries a unique payment reference.
2. Given an acceptance response, when it is processed, then the payment is recorded as accepted with the FastPay reference.
3. Given a timeout after the request was sent, when no outcome is known, then the payment is marked "outcome unknown" and is neither resubmitted nor rerouted automatically.

- **Deferred:** automatic retry using idempotent submission (D-02).
- **Out of scope:** other corridors; FX rate changes; production connectivity.
- **Architecture constraints:** C-CERT applies. Extend the existing orchestration layer, subject to the technical spike. C1: settlement within 4 business hours at p95.
- **NFRs:** encrypted transport and authentication as the FastPay specification requires; no account data in plain-text logs.
- **Dependencies:** 2.1; `[External: API specification review]`; `[External: orchestration technical spike]`
- **Complexity:** 3

### 1.3 `s1-3-fastpay-exception-handling`
**As an** FX Operations Analyst, **I want** rejected, returned and unknown-outcome payments queued with their reason, **so that** they are resolved quickly and do not erode settlement time (M1).

**Acceptance criteria**
1. Given a FastPay rejection, when it is received, then the payment appears in the exception queue with its reason code.
2. Given a returned payment, when the return is received, then the payment is marked returned and queued, and is not automatically resent.
3. Given an "outcome unknown" payment, when an analyst records a confirmed outcome and its evidence, then the payment moves to that state and the analyst and time are logged.

- **Out of scope:** automated repair of payment data; customer notifications.
- **Architecture constraints:** C-CERT applies.
- **NFRs:** audit trail for every manual action.
- **Dependencies:** 1.2
- **Complexity:** 2

### 1.4 `s1-4-fastpay-settlement-reconciliation`
**As an** FX Operations Analyst, **I want** FastPay settlement records matched against the bank's payments, **so that** M1 is based on confirmed settlements.

**Acceptance criteria** (verified against sample settlement records)
1. Given a record matching a payment's reference, amount and currency, when reconciliation runs, then the payment is marked reconciled with its settlement timestamp.
2. Given a mismatched amount or currency, when reconciliation runs, then a break is raised showing both values.
3. Given an unmatched record, or a payment with no record after the agreed cut-off, when reconciliation runs, then it is listed as a break.

- **Out of scope:** reconciliation for correspondent corridors; general ledger changes.
- **Architecture constraints:** C-CERT applies.
- **NFRs:** reconciliation results retained; the retention period is not defined.
- **Dependencies:** 1.2; `[External: FastPay settlement record format]`
- **Complexity:** 3
- ⚠️ Scope addition.

### 1.5 `s1-5-certification-and-live-enablement`
**As an** SME Business Owner, **I want** live NZD/PHP routing enabled once FastPay certifies the integration, **so that** my payments get faster settlement (M1, M2).

**Acceptance criteria**
1. Given certification has not been recorded, when a user attempts to enable live FastPay routing, then the attempt is refused and logged.
2. Given the agreed certification scope, when testing is complete, then FastPay's written certification is stored as release evidence.
3. Given recorded certification and verified production connectivity, when an authorised user enables live routing, then new NZD/PHP payments are routed to FastPay and the change is logged.

- **Deferred:** production p95 and live fallback verification (D-03).
- **Out of scope:** NZD/INR and NZD/VND.
- **Architecture constraints:** C-CERT applies.
- **NFRs:** enablement restricted to authorised roles.
- **Dependencies:** 1.1–1.4, 2.1, 2.3, 3.1; `[External: DMZ to FastPay production connectivity]`
- **Complexity:** 2
- ⚠️ Scope addition.

### 2.1 `s2-1-routing-rules-engine`
**As an** International Payments Engineer, **I want** corridor routes resolved from programmatic rules, **so that** NZD/PHP can be moved to FastPay and meet M1.

**Acceptance criteria**
1. Given an active NZD/PHP rule, when a payment is routed, then the route named by the rule is selected and the rule version is recorded.
2. Given a valid rule change, when it is published, then subsequent payments use it without a deployment.
3. Given an invalid rule, when publication is attempted, then it is rejected and the previous version stays active.
4. Given certification is not recorded, when a live NZD/PHP payment is routed, then the correspondent route is selected.

- **Out of scope:** a rules editing UI; migrating the other 11 corridors (2.2).
- **Architecture constraints:** C-CERT applies. Extend the existing orchestration layer rather than rewriting it, subject to the spike.
- **NFRs:** rule changes are access-controlled and audited.
- **Dependencies:** `[External: orchestration technical spike]`
- **Complexity:** 3

### 2.2 `s2-2-corridor-rules-migration` (migration story format)
**As an** International Payments Engineer, **I want** the other 11 corridors moved from static files to the engine, **so that** routing is managed in one place and the NZD/PHP change behind M1 does not leave two routing mechanisms. This is a weak metric link.

**Acceptance criteria**
1. Given the static configuration for 11 corridors, when rules are migrated, then an inventory maps every configuration entry to a rule.
2. Given a representative payment set for each corridor, when both mechanisms run in parallel, then route decisions match for every payment before cutover.
3. Given a cut-over corridor, when rollback is invoked, then its static configuration route is restored without a deployment.
4. Given all corridors are cut over and verified, when the static files are retired, then no payment reads from them.

- **Out of scope:** changing any corridor's provider or routing behaviour.
- **Architecture constraints:** none from C-CERT. These corridors do not use FastPay.
- **NFRs:** no payment interruption during cutover.
- **Dependencies:** 2.1
- **Complexity:** 2

### 2.3 `s2-3-automatic-fallback`
**As an** SME Business Owner, **I want** payments sent via the existing correspondent when FastPay is unavailable, **so that** an outage does not stop my payment and damage the confidence behind M2.

**Acceptance criteria** (verified with fault injection on the stub)
1. Given the configured unavailability condition is met, when 30 seconds have elapsed from the first qualifying failure, then new NZD/PHP payments are routed to the correspondent and operations is alerted.
2. Given a payment that was definitely not received by FastPay, when fallback is active, then it is sent once via the correspondent.
3. Given an "outcome unknown" payment, when fallback activates, then it is held in the exception queue and is not sent to the correspondent.
4. Given fallback is active and FastPay has recovered, when an authorised user restores the route, then new payments use FastPay and already-rerouted payments are not resubmitted.

- **Out of scope:** automatic failback; fallback for other corridors.
- **Architecture constraints:** C-CERT applies. C2: activation within 30 seconds of FastPay availability failure.
- **NFRs:** 30-second activation; no duplicate submission.
- **Dependencies:** 1.2, 1.3, 2.1
- **Complexity:** 3

### 3.1 `s3-1-payment-status-capture`
**As an** FX Operations Analyst, **I want** each payment status change recorded with its time and route, **so that** NZD/PHP settlement latency (M1) can be measured.

**Acceptance criteria**
1. Given a payment on any corridor, when its status changes, then the status, timestamp, corridor and route are recorded.
2. Given a duplicate or out-of-order status message, when it is processed, then it is retained in history and a final state is not overwritten by an earlier one.
3. Given settled NZD/PHP payments in a date range, when the latency report runs, then it shows p95 business-hour latency over all of them, split by FastPay and fallback route.

- **Out of scope:** the operations view (3.2); merchant portal visibility.
- **Architecture constraints:** C-CERT applies.
- **NFRs:** status history is immutable; the recording delay target is not defined.
- **Dependencies:** 1.2, 2.1
- **Complexity:** 2
- **Note:** correspondent corridors may supply fewer status events than FastPay. Confirm what "real-time" can mean for them.

### 3.2 `s3-2-operations-corridor-status-view`
**As an** FX Operations Analyst, **I want** to see in-flight payments by corridor, **so that** I can act on delayed payments before they miss the M1 target.

**Acceptance criteria**
1. Given in-flight payments, when I select a corridor, then I see each payment's current status, route and age.
2. Given a status change is recorded, when I refresh the view, then the new status is shown.
3. Given an NZD/PHP payment older than the warning threshold, when I view the corridor, then it is flagged.
4. Given a user without the operations role, when they request the view, then access is refused.

- **Out of scope:** merchant portal UI; historical analytics.
- **Architecture constraints:** none from C-CERT. This is read-only and outside the FastPay integration.
- **NFRs:** role-based access; refresh latency target not defined.
- **Dependencies:** 3.1
- **Complexity:** 2

---

## Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Excluded, with reason |
|---|---|---|
| C-CERT | 1.2, 1.3, 1.4, 1.5, 2.1, 2.3, 3.1 | 1.1 (vendor engagement), 2.2 (no FastPay corridors), 3.2 (read-only view) |

✅ All seven triggering stories carry the constraint. Constraints checked: 1. Trigger assignment and exclusions still need operator confirmation.

## Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1: settlement p95 < 4 business hours | 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2 (weak), 3.1, 3.2 |
| M2: SME volume +10% | 1.5, 2.3 |

There are no metric gaps and no unlinked stories. Weaknesses to address:
- **Outage indicator:** "Zero payment failures due to FastPay outage" is a success indicator with no metric. I recommend adding it as M3, mapped to 2.3.
- **M1 definition:** it needs start and end events, a business-hours calendar, and a decision on whether fallback payments count. They can take 3 business days, so more than 5% of them would break p95.
- **M1 measurement:** calculate p95 from all payments, not daily samples.
- **M2 attribution:** one corridor may not lift total SME international volume by 10%. Report NZD/PHP volume separately.

## Scope accumulator

- **MVP items:** 4, all covered:

| MVP item | Stories |
|---|---|
| 1. Rules engine | 2.1, 2.2 |
| 2. Status tracking | 3.1, 3.2 |
| 3. FastPay corridor | 1.2, 1.3 |
| 4. Fallback | 2.3 |

- **Stories:** 10. **Ratio:** 2.5. **Deferred stories:** 0. **Unlinked stories:** 0.

⚠️ **Scope drift detected.** Stories 1.1, 1.4 and 1.5 go beyond the four MVP items. I chose **1, intentional growth**, because certification requires this work. Proposed addition to the discovery MVP scope, for Mike Thompson and Anna Lee to approve:

> 5. FastPay scheme certification (clause 7.3), including settlement reconciliation and certification-gated live enablement.

The rest of the ratio comes from splitting large MVP items.

## NFR profile (`nfr-profile.md`)

| Area | Position |
|---|---|
| Performance | p95 settlement < 4 business hours; fallback within 30 seconds |
| Security | Authenticated, encrypted FastPay transport; role-based access; audit trail |
| Data classification | Confidential (my proposal) |
| Data residency | Not defined |
| Availability SLA | Not defined |
| Compliance | FastPay scheme rules, clause 7.3 |

- **Human sign-off:** required before definition-of-ready, because of clause 7.3.
- **Possible omissions:** the discovery does not mention AML/CFT, sanctions screening or privacy obligations. Compliance should confirm whether the new FastPay path and fallback affect them. I have not added them as constraints.

## Decisions to log (`decisions.md`)

| ID | Type | Decision | Revisit trigger |
|---|---|---|---|
| D-01 | SCOPE | Add certification, reconciliation and live enablement to MVP (pending approval) | Approver response |
| D-02 | SCOPE | Defer idempotent automatic retry; API support is unconfirmed | Reinstate when the specification confirms it and it is testable |
| D-03 | SCOPE | Defer production p95 and live fallback checks to post-go-live verification; production is not yet reachable | Connectivity in place and certification granted |
| D-04 | DESIGN | Hold unknown-outcome payments; restore the FastPay route manually | Specification provides a reliable status query |
| D-05 | SCOPE | C-CERT trigger assignments and three exclusions, as above | Certification scope received (1.1) |

**Still open:** the FastPay unavailability threshold, the settlement cut-off and the status warning threshold.

**Data model diagram:** not produced for 2.1, 3.1 or the other stories that persist data. It must use real table and column names, and I could not read the migration files.

## Not written or updated

No files were saved, and `pipeline-state.json`, `pipeline-timings.jsonl` and `capture-log.md` were **not** updated. When saving, set the feature to `stage: "definition"` with `slicingStrategy: "risk-first"`, nest the stories under their three epics, and copy the matrix into `contributingStories`. I recommend health `amber` rather than the skill's default `green` until D-01 is approved.

**Definition drafted:** 3 epics, 10 stories (complexity 1: one story; 2: five; 3: four).

**Next:** submit the certification application (1.1) early, then run `/estimate` and `/review`. No learnings were written to `workspace/learnings.md`.