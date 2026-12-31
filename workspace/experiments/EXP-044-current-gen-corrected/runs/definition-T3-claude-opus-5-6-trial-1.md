# Definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

I've broken this into **3 epics and 10 stories**, covering all 4 MVP items. I have no file access in this run, so nothing has been saved and pipeline state has not been updated. The artefacts are below, ready to save.

**Needs a human decision:**

1. **FastPay certification is a hard go-live gate, but it is missing from Constraints and MVP Scope.** It appears only in Background (clause 7.3, 4–8 weeks from application). I have treated it as constraint **C3**, given it a story, and added it to every story that triggers it. Mike Thompson and Anna Lee should approve the discovery change.
2. **Automatic fallback could pay a supplier twice.** If FastPay times out after accepting a payment, rerouting it duplicates it, and FastPay idempotency is unconfirmed. I applied the 30-second rule to new payments and hold those with an unknown outcome (S3.2). Please confirm this reading of C2.
3. **Heavy fallback use would cause M1 to miss.** Fallback payments settle in about 3 business days, so p95 fails if more than 5% use it. Decide whether M1 includes them.
4. **Migrating the other 11 corridors moves neither metric.** It is approved scope, so I kept it, off the go-live path.
5. **The "zero failures due to FastPay outage" success indicator has no metric.** I recommend adding one through `/benefit-metric`.

## Entry check and choices made

| Check | Result |
|---|---|
| Discovery | Approved 2026-04-12 |
| Benefit metric | Active, 2 metrics with targets |
| Personas | SME Business Owner, International Payments Engineer, FX Operations Analyst (from discovery; none are listed in the benefit-metric artefact) |
| Reference materials, architecture guardrails, standards index | Not provided, so not checked. Domain tags omitted |
| Story and epic templates | Not provided. I used the fields named in the skill, so check against the templates when saving |

| Decision point | Option taken |
|---|---|
| Slicing strategy | **4, Risk-first.** Certification lead time, idempotency, network access and orchestration fit can each block go-live |
| Epic grouping | Accepted as proposed |
| Certification story outside MVP list | **1, Add to MVP scope** |
| S1.3 and S2.4 format | **1, Migration story** |
| New data entities | Proceed provisionally; schema reuse check outstanding |
| Scope ratio | **3, Ratio is misleading** |
| Learnings and `/estimate` | Skipped |

**Delivery order:** S2.1 → S1.1 → S3.2 → S3.1 → S2.2 → S1.2 → S3.3 → S2.3 → S2.4. S1.3 can follow S1.2 at any time.

Start S2.3's FastPay engagement immediately, and ask whether the application can be lodged before the build is complete.

---

## Epic 1: Programmatic corridor routing

`epics/corridor-routing-engine.md`

**Goal:** Replace static routing configuration with a rules engine that can direct NZD/PHP to FastPay.
**Slicing strategy:** Risk-first
**Metrics:** M1, M2
**Guardrails:** File not available, not assessed
**Out of scope:** NZD/INR and NZD/VND on FastPay; FX rate calculation

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Existing payment orchestration] --> ENGINE[Corridor routing engine]\n    RULES[Rule management] --> ENGINE\n    ENGINE --> HEALTH[FastPay availability monitor]\n    ENGINE --> FP[FastPay adapter]\n    ENGINE --> CORR[Existing correspondent route]\n    FP --> GATE[Certification gate]\n    GATE --> API[FastPay API]\n    FP --> RESOLVE[Unknown outcome resolver]\n    RESOLVE --> CORR\n    API --> RECON[Settlement reconciliation]\n    FP --> STATUS[Payment status tracking]\n    CORR --> STATUS\n    RECON --> STATUS"}}---

*These are logical components. Replace them with real module paths once the repository is available.*

### S1.1: Route a payment using corridor rules

`stories/route-by-corridor-rule.md`

**As an** International Payments Engineer, **I want** payment routes selected by a rules engine, **so that** NZD/PHP can be directed to FastPay, enabling M1 (settlement latency).

**Acceptance criteria**
- **AC1:** Given an active rule mapping NZD/PHP to a route, when an NZD/PHP payment is submitted, then it is sent to that route and the rule version used is recorded against it.
- **AC2:** Given a corridor with no active rule, when a payment is submitted, then it is not sent to any route and a "no active rule" error identifies the corridor.
- **AC3:** Given a corridor not yet migrated to the engine, when a payment is submitted, then it follows its existing static configuration route.
- **AC4:** Given the engine cannot read its rules, when an NZD/PHP payment is submitted, then it goes to the correspondent and an alert is raised.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification (clause 7.3). Extend the existing orchestration layer; do not rewrite it.
**Dependencies:** [External: orchestration technical spike, outcome unconfirmed]
**Out of scope:** Rule editing (S1.2); moving other corridors (S1.3)
**NFRs:** Routing decisions are auditable. Routing latency target not defined.
**Complexity:** 3 | **Scope stability:** Unstable until the spike reports

---CANVAS-JSON: {"type":"data-model","title":"Data model: corridor rules","content":{"mermaid":"erDiagram\n    CORRIDOR_RULES {\n        uuid id PK\n        text corridor\n        text primary_route\n        text fallback_route\n        integer version\n        text status\n    }"}}---

### S1.2: Change corridor rules without a deployment

`stories/change-rules-without-deployment.md`

**As an** International Payments Engineer, **I want** to change and revert corridor rules without a deployment window, **so that** NZD/PHP can be moved to or from FastPay quickly, supporting M1.

**Acceptance criteria**
- **AC1:** Given an authorised engineer, when they activate a valid rule change, then subsequent payments use the new version without a deployment.
- **AC2:** Given a rule naming an unknown route, when activation is attempted, then it is rejected and the current rule remains active.
- **AC3:** Given a previous rule version, when an engineer reverts to it, then subsequent payments use that version.
- **AC4:** Given any activation or reversion, when it completes, then the user, time, old version and new version are visible in the change history.
- **AC5:** Given a user without rule-change permission, when they attempt a change, then it is refused and the attempt is logged.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification. A rule change must not bypass the certification gate in S2.1.
**Dependencies:** `route-by-corridor-rule`
**Out of scope:** Graphical rule editor; automated rule optimisation
**NFRs:** Role-based access and audit history. Whether changes need a second approver is an open question.
**Complexity:** 2 | **Scope stability:** Stable

---CANVAS-JSON: {"type":"data-model","title":"Data model: rule changes","content":{"mermaid":"erDiagram\n    CORRIDOR_RULES {\n        uuid id PK\n        text corridor\n        integer version\n        text status\n    }\n    CORRIDOR_RULE_CHANGES {\n        uuid id PK\n        uuid old_rule_id FK\n        uuid new_rule_id FK\n        text changed_by\n        timestamptz changed_at\n    }\n    CORRIDOR_RULES ||--o{ CORRIDOR_RULE_CHANGES : records"}}---

### S1.3: Migrate all 12 corridors to the rules engine

`stories/migrate-corridor-rules.md` | **Migration story**

**As an** International Payments Engineer, **I want** all 12 corridors moved from static files to the engine with no change in routing, **so that** existing payment flows are not disrupted, protecting M2 (SME payment volume).

⚠️ **Story gap:** This protects M2 but does not move it. Kept because it is approved MVP scope.

**Migration approach:** Compare engine and static decisions in parallel, cut over corridor by corridor, then retire the static files. NZD/PHP keeps whichever approved route is active at cutover.

**Acceptance criteria**
- **AC1:** Given all 12 corridor configurations, when they are loaded into the engine, then each corridor has exactly one active rule.
- **AC2:** Given an agreed set of payments per corridor, when both methods evaluate them, then every route matches or the corridor is blocked from cutover.
- **AC3:** Given a corridor has been cut over, when rollback is triggered, then subsequent payments use the static configuration.
- **AC4:** Given all 12 corridors are cut over and accepted, when the static files are retired, then test payments on every corridor still route correctly.

**Architecture constraints:** C3 excluded: this preserves existing routes and does not change the FastPay integration.
**Dependencies:** `route-by-corridor-rule`, `change-rules-without-deployment`
**Out of scope:** Changing any corridor's provider; adding corridors
**NFRs:** No payment lost or duplicated during cutover
**Complexity:** 2 | **Scope stability:** Stable. Assumes NZD/PHP is one of the 12 corridors.

---

## Epic 2: Certified NZD/PHP payments via FastPay

`epics/fastpay-nzd-php.md`

**Goal:** Build, certify and launch same-day NZD/PHP settlement.
**Slicing strategy:** Risk-first
**Metrics:** M1, M2
**Out of scope:** NZD/INR and NZD/VND; merchant portal changes

### S2.1: Submit an NZD/PHP payment through FastPay

`stories/submit-payment-via-fastpay.md`

**As an** SME Business Owner, **I want** my NZD/PHP supplier payment sent through FastPay, **so that** it settles within 4 business hours rather than 3 business days (M1).

**Acceptance criteria**
- **AC1:** Given a valid NZD/PHP payment and a FastPay stub built from the API specification, when it is submitted, then the stub receives one correctly formed request and the FastPay reference is stored.
- **AC2:** Given FastPay rejects a payment, when the response is received, then the payment is marked rejected with the reason and is not reported as sent.
- **AC3:** Given a submission is retried, when the retry is sent, then it carries the same unique payment reference as the original.
- **AC4:** Given live mode and no valid certification record, when any caller attempts a FastPay submission, then no request leaves the bank and the payment uses the correspondent.
- **AC5:** Given a user without certification-approval permission, when they try to create or change a certification record, then it is refused and logged.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification. The gate applies to **all** live volume, including pilots and low-value production tests. C1: settlement within 4 business hours at p95.
**Dependencies:** [External: FastPay API specification review, including idempotency, outcome unconfirmed]
**Out of scope:** Reconciliation (S2.2); outage handling (S3.1, S3.2); FX rate changes
**NFRs:** Encrypted transport; credentials held in the approved secrets store; no full account details in logs
**Complexity:** 3 | **Scope stability:** Unstable until idempotency is confirmed

---CANVAS-JSON: {"type":"data-model","title":"Data model: FastPay submissions","content":{"mermaid":"erDiagram\n    FASTPAY_SUBMISSIONS {\n        uuid id PK\n        text payment_reference UK\n        text fastpay_reference\n        text outcome\n        text rejection_reason\n        timestamptz submitted_at\n    }\n    SCHEME_CERTIFICATIONS {\n        uuid id PK\n        text scheme\n        text corridor\n        text certificate_reference\n        text status\n        text approved_by\n        timestamptz certified_at\n    }"}}---

### S2.2: Reconcile FastPay settlements and handle exceptions

`stories/reconcile-fastpay-settlements.md`

**As an** FX Operations Analyst, **I want** FastPay settlements matched to our payments and mismatches raised, **so that** settlement times are accurate and delays are resolved, supporting M1.

**Acceptance criteria**
- **AC1:** Given a settlement record matching a payment's reference, amount and currency, when reconciliation runs, then the payment is marked settled with FastPay's settlement time.
- **AC2:** Given an amount or currency mismatch, when reconciliation runs, then an exception shows both values and the payment is not marked settled.
- **AC3:** Given a settlement record with no matching payment, when reconciliation runs, then an unmatched exception is raised.
- **AC4:** Given the same settlement record is received twice, when reconciliation runs, then only one settlement is recorded.
- **AC5:** Given an open exception, when an analyst resolves it, then the resolution, user and time are recorded.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification, which explicitly covers reconciliation and exception handling.
**Dependencies:** `submit-payment-via-fastpay`; [External: FastPay settlement record format, unconfirmed]
**Out of scope:** Correspondent reconciliation changes; general ledger redesign
**NFRs:** Auditable resolution history. Retention period not defined.
**Complexity:** 2 | **Scope stability:** Unstable until the format is known

---CANVAS-JSON: {"type":"data-model","title":"Data model: settlement reconciliation","content":{"mermaid":"erDiagram\n    FASTPAY_SUBMISSIONS {\n        uuid id PK\n        text payment_reference UK\n        text fastpay_reference\n    }\n    SETTLEMENT_RECONCILIATIONS {\n        uuid id PK\n        uuid submission_id FK\n        text settlement_reference UK\n        numeric settled_amount\n        text currency\n        text status\n        text resolution\n        text resolved_by\n        timestamptz resolved_at\n        timestamptz settled_at\n    }\n    FASTPAY_SUBMISSIONS |o--o{ SETTLEMENT_RECONCILIATIONS : matched_to"}}---

### S2.3: Obtain FastPay scheme certification

`stories/obtain-fastpay-certification.md`

> ⚠️ **SCOPE NOTE:** This was not in the discovery MVP list. It is necessary because clause 7.3 prohibits live volume without certification. **Option 1 taken: add to MVP scope.**

**As an** International Payments Engineer, **I want** FastPay to certify our routing integration, **so that** we can lawfully send live NZD/PHP payments under the scheme agreement and realise M1.

**Acceptance criteria**
- **AC1:** Given FastPay's certification requirements, when the evidence pack is reviewed, then every requirement for API integration, reconciliation and exception handling has linked evidence and an owner.
- **AC2:** Given a complete application, when it is submitted, then FastPay's acknowledgement, submission date and expected decision date are recorded.
- **AC3:** Given FastPay raises a finding, when it is closed, then the finding, fix and FastPay's acceptance are recorded.
- **AC4:** Given FastPay issues certification, when an authorised approver records it, then the record contains the certificate reference, date, scope and any conditions.

**Architecture constraints:** C3: this story satisfies the clause 7.3 gate.
**Dependencies:** `route-by-corridor-rule`, `change-rules-without-deployment`, `submit-payment-via-fastpay`, `reconcile-fastpay-settlements`, `automatic-correspondent-fallback`, `resolve-unknown-payment-outcomes`; [External: FastPay technical assurance team, 4–8 weeks from application]; [External: FastPay test environment and any connectivity it needs, unconfirmed]
**Out of scope:** Certification for NZD/INR or NZD/VND; renegotiating scheme rules
**NFRs:** Evidence contains no real customer data
**Complexity:** 2 | **Scope stability:** Unstable; FastPay controls the outcome and timing

### S2.4: Launch NZD/PHP on FastPay

`stories/launch-nzd-php-fastpay.md` | **Migration story**

**As an** SME Business Owner, **I want** my live NZD/PHP payments moved to FastPay, **so that** suppliers are paid the same day, moving M1 and giving me reason to send more through the bank (M2).

**Migration approach:** Verify the gate, activate the FastPay rule, monitor, and revert to the correspondent if needed.

**Acceptance criteria**
- **AC1:** Given certification is missing or does not cover NZD/PHP, when launch is attempted, then activation is blocked and payments stay on the correspondent.
- **AC2:** Given valid certification, passed fallback tests and confirmed production connectivity, when the launch checklist is reviewed, then a named approver records a go or no-go decision.
- **AC3:** Given a rehearsal in a non-production environment, when the FastPay rule is activated, then new NZD/PHP payments use FastPay and all other corridors are unchanged.
- **AC4:** Given FastPay is active in the rehearsal, when rollback is triggered, then new payments use the correspondent and payments already accepted by FastPay are not resent.
- **AC5:** Given rehearsal payments with known submission and settlement times, when the M1 report runs, then its p95 matches the independently calculated value.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification; no live volume, including pilots, before it is granted. C1 and C2 also apply.
**Dependencies:** `obtain-fastpay-certification`, `track-in-flight-payments`; [External: DMZ connectivity to FastPay production, network team capacity unconfirmed]
**Out of scope:** Retiring the correspondent, which remains the fallback; customer marketing
**NFRs:** Rollback without a deployment
**Complexity:** 2 | **Scope stability:** Unstable; depends on two external parties

---

## Epic 3: Payment resilience and visibility

`epics/payment-resilience-visibility.md`

**Goal:** Keep NZD/PHP payments moving during FastPay outages and show where every payment is.
**Slicing strategy:** Risk-first
**Metrics:** M1, M2
**Out of scope:** Merchant portal visibility; additional fallback providers

### S3.1: Fall back automatically when FastPay is unavailable

`stories/automatic-correspondent-fallback.md`

**As an** SME Business Owner, **I want** new payments to use the correspondent when FastPay is down, **so that** they still go through and I keep using the bank for international payments (M2).

**Acceptance criteria**
- **AC1:** Given FastPay is the active route, when it becomes unavailable in a simulated outage, then new NZD/PHP payments route to the correspondent within 30 seconds of the failure starting.
- **AC2:** Given a payment arrives before fallback activates and was never sent to FastPay, when fallback activates, then it is routed to the correspondent once.
- **AC3:** Given fallback is active, when FastPay meets the configured recovery criteria, then new payments return to FastPay and those already sent to the correspondent stay there.
- **AC4:** Given fallback activates or ends, when the change occurs, then operations receives an alert with the time and reason.
- **AC5:** Given FastPay rejects one payment for a business reason, when the rejection is received, then corridor-wide fallback does not activate.

**Architecture constraints:** C2: automatic activation within 30 seconds, measured from the failure, not its detection. C3: this story's implementation scope falls within FastPay certification.
**Dependencies:** `route-by-corridor-rule`, `submit-payment-via-fastpay`, `resolve-unknown-payment-outcomes`
**Out of scope:** Payments with an unknown FastPay outcome (S3.2); correspondent outages
**NFRs:** The availability monitor must not be a single point of failure
**Complexity:** 3 | **Scope stability:** Unstable until "unavailable" and recovery criteria are defined

### S3.2: Resolve unknown outcomes before rerouting

`stories/resolve-unknown-payment-outcomes.md`

**As an** SME Business Owner, **I want** the bank to establish whether FastPay accepted my payment before resending it, **so that** my supplier is not paid twice and I trust the bank with more payments (M2).

**Acceptance criteria**
- **AC1:** Given a submission times out without a response, when the timeout occurs, then the payment is marked "outcome unknown" and is not sent to the correspondent.
- **AC2:** Given an unknown payment, when FastPay confirms acceptance, then it continues as a FastPay payment.
- **AC3:** Given an unknown payment, when FastPay definitively confirms it was not accepted and will not be processed, then it is sent to the correspondent exactly once.
- **AC4:** Given an unknown payment exceeds the agreed holding limit, when the limit passes, then an analyst is alerted and it remains held for a recorded manual decision.

**Architecture constraints:** C3: this story's implementation scope falls within FastPay certification. C2: the 30-second rule is interpreted as covering new and unsent payments only.
**Dependencies:** `submit-payment-via-fastpay`; [External: FastPay status lookup and idempotency behaviour, unconfirmed]
**Out of scope:** Recalling settled payments; duplicate instructions entered by customers
**NFRs:** Zero duplicate payments caused by rerouting; manual decisions audited
**Complexity:** 3 | **Scope stability:** Unstable; design changes if FastPay has no status lookup

---CANVAS-JSON: {"type":"data-model","title":"Data model: unknown outcomes","content":{"mermaid":"erDiagram\n    FASTPAY_SUBMISSIONS {\n        uuid id PK\n        text payment_reference UK\n        text outcome\n        timestamptz submitted_at\n    }\n    OUTCOME_RESOLUTIONS {\n        uuid id PK\n        uuid submission_id FK\n        text decision\n        text decided_by\n        timestamptz decided_at\n    }\n    FASTPAY_SUBMISSIONS ||--o{ OUTCOME_RESOLUTIONS : resolved_by"}}---

### S3.3: Track in-flight payments by corridor

`stories/track-in-flight-payments.md`

**As an** FX Operations Analyst, **I want** to see the current status of in-flight payments by corridor, **so that** I can act on delays and settlement latency can be measured (M1).

**Acceptance criteria**
- **AC1:** Given in-flight payments on several corridors, when an analyst selects one, then only its payments appear, each with status, route, submission time and elapsed time.
- **AC2:** Given a payment's status changes in the platform, when the event is recorded, then the view shows it within 10 seconds.
- **AC3:** Given a payment fell back or has an unknown outcome, when it is viewed, then that state is clearly distinguished from normal processing.
- **AC4:** Given status updates have stopped arriving from a route, when an analyst views that corridor, then it shows the last update time and a stale-data warning.
- **AC5:** Given a payment settles, when its history is viewed, then submission and settlement timestamps are available for the M1 calculation.

**Architecture constraints:** C3 excluded: this reads internal status events and makes no FastPay calls.
**Dependencies:** `route-by-corridor-rule`, `submit-payment-via-fastpay`, `reconcile-fastpay-settlements`; [External: status feeds for existing corridors, granularity unconfirmed]
**Out of scope:** Merchant portal or customer-facing tracking; predictive delay alerts
**NFRs:** Role-based access; account details masked. The 10-second figure is my proposal, as discovery does not define "real-time".
**Complexity:** 2 | **Scope stability:** Unstable; correspondents may provide only coarse statuses

---CANVAS-JSON: {"type":"data-model","title":"Data model: payment status","content":{"mermaid":"erDiagram\n    PAYMENT_STATUS_EVENTS {\n        uuid id PK\n        text payment_reference\n        text corridor\n        text route\n        text status\n        timestamptz occurred_at\n    }"}}---

**Data model caveat:** All table names are proposed. I could not check the existing schema, so its payment tables are omitted rather than guessed. Complete the ADR-026 reuse check before building.

---

## Certification constraint check (Step 4a)

**C3: FastPay scheme certification** | Process gate | Contractual, clause 7.3

| Story | Triggers C3? | Rationale | In story? |
|---|---|---|---|
| S1.1 | Yes | Selects the FastPay route | ✅ |
| S1.2 | Yes | Can activate the FastPay route | ✅ |
| S1.3 | No | Preserves existing routes | Exclusion noted |
| S2.1 | Yes | Implements the API integration | ✅ |
| S2.2 | Yes | Implements reconciliation and exceptions | ✅ |
| S2.3 | Gate owner | Obtains the certification | ✅ |
| S2.4 | Yes | Starts live volume | ✅ |
| S3.1 | Yes | Implements outage handling | ✅ |
| S3.2 | Yes | Implements exception handling | ✅ |
| S3.3 | No | Reads internal events only | Exclusion noted |

Constraints checked: 1 | Stories carrying C3: 8 | Exclusions: 2, **awaiting human confirmation**

## Benefit coverage

| Metric | Stories that move or enable it | Assessment |
|---|---|---|
| M1: Settlement latency | S1.1, S1.2, S2.1, S2.2, S2.3, S2.4, S3.3 | Covered |
| M2: SME payment volume | S2.4; protected by S3.1, S3.2, S1.3 | Covered, but relies on faster settlement alone attracting volume |

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Routing engine | S1.1, S1.2, S1.3 |
| 2. In-flight tracking | S3.3 |
| 3. NZD/PHP via FastPay | S2.1, S2.2, S2.4 |
| 4. Automatic fallback | S3.1, S3.2 |
| Addition | S2.3 |

- **Coverage:** 4 of 4 MVP items
- **Ratio:** 10 stories to 4 items, or 2.5
- **Additions:** 1, provisionally accepted
- **Deferred stories:** 0
- **Stories without a strong metric link:** 1 (S1.3)

The ratio exceeds 1.5 because the MVP items are broad. The only real addition is certification, which is mandatory.

## NFR profile

`nfr-profile.md` | **Status: Draft, needs human sign-off before definition of ready**

| Area | Requirement |
|---|---|
| Performance | NZD/PHP p95 under 4 business hours; status visible within 10 seconds (proposed) |
| Resilience | Fallback within 30 seconds; no duplicates from rerouting |
| Security | Encrypted transport, managed credentials, role-based access, masked account data, audit history |
| Data classification | Confidential (proposed) |
| Data residency | Not defined; confirm where FastPay processes and stores data |
| Availability SLA | Not defined |
| Compliance | FastPay scheme rules, clause 7.3. Discovery does not mention AML/CFT, sanctions screening or privacy; compliance should confirm existing controls cover the new route |

## Entries for `decisions.md`

| Type | Decision | Revisit when |
|---|---|---|
| SCOPE | Add certification to MVP and record it as C3 | Discovery approvers review |
| SCOPE | FastPay ACs use a specification-based stub; sandbox ACs deferred | FastPay test environment is available |
| SCOPE | Production p95 and production fallback checks deferred to post-launch verification | Certification granted and corridor live |
| DESIGN | Hold unknown outcomes; apply 30-second fallback to new and unsent payments | FastPay idempotency and status lookup confirmed |
| DESIGN | S1.3 and S3.3 excluded from C3 | Either story changes the FastPay integration |
| SCOPE | Keep S1.3 despite weak metric linkage, off the go-live path | Benefit metrics updated |

## Open questions

| Question | Suggested owner | Blocks |
|---|---|---|
| Can we apply for certification before the build is complete, and do later changes require recertification? | FastPay | S2.3, launch date |
| Does FastPay support idempotent submission and status lookup? | Payments engineering | S2.1, S3.2 |
| What were the results of the API review, orchestration spike and network assessment? | CTO's team | S1.1, S2.1, S2.4 |
| Which calendar and cut-off times define "business hours" across New Zealand and the Philippines? | International Payments | M1 reporting |
| Does M1 include fallback payments? | Mike Thompson | M1 reporting |

## Pipeline state to apply

Set feature-level guardrails from the registry if one exists, and append the timing record when saving; I have no captured start time.

```json
{
  "stage": "definition",
  "health": "green",
  "updatedAt": "[set when saved]",
  "slicingStrategy": "risk-first",
  "epics": [
    {
      "slug": "corridor-routing-engine",
      "name": "Programmatic corridor routing",
      "status": "not-started",
      "stories": [
        { "slug": "route-by-corridor-rule", "name": "Route a payment using corridor rules", "stage": "definition", "health": "green" },
        { "slug": "change-rules-without-deployment", "name": "Change corridor rules without a deployment", "stage": "definition", "health": "green" },
        { "slug": "migrate-corridor-rules", "name": "Migrate all 12 corridors to the rules engine", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "fastpay-nzd-php",
      "name": "Certified NZD/PHP payments via FastPay",
      "status": "not-started",
      "stories": [
        { "slug": "submit-payment-via-fastpay", "name": "Submit an NZD/PHP payment through FastPay", "stage": "definition", "health": "green" },
        { "slug": "reconcile-fastpay-settlements", "name": "Reconcile FastPay settlements and handle exceptions", "stage": "definition", "health": "green" },
        { "slug": "obtain-fastpay-certification", "name": "Obtain FastPay scheme certification", "stage": "definition", "health": "green" },
        { "slug": "launch-nzd-php-fastpay", "name": "Launch NZD/PHP on FastPay", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "payment-resilience-visibility",
      "name": "Payment resilience and visibility",
      "status": "not-started",
      "stories": [
        { "slug": "automatic-correspondent-fallback", "name": "Fall back automatically when FastPay is unavailable", "stage": "definition", "health": "green" },
        { "slug": "resolve-unknown-payment-outcomes", "name": "Resolve unknown outcomes before rerouting", "stage": "definition", "health": "green" },
        { "slug": "track-in-flight-payments", "name": "Track in-flight payments by corridor", "stage": "definition", "health": "green" }
      ]
    }
  ],
  "metrics": [
    { "id": "M1", "contributingStories": ["route-by-corridor-rule", "change-rules-without-deployment", "submit-payment-via-fastpay", "reconcile-fastpay-settlements", "obtain-fastpay-certification", "launch-nzd-php-fastpay", "track-in-flight-payments"] },
    { "id": "M2", "contributingStories": ["launch-nzd-php-fastpay", "automatic-correspondent-fallback", "resolve-unknown-payment-outcomes", "migrate-corridor-rules"] }
  ]
}
```

## Status

**The decomposition is complete. Saving, the pipeline update, and the guardrail and schema checks are outstanding.**

Next, save the artefacts and get the C3 discovery change approved. Then run `/review`, starting with **S2.1, S3.2 and S2.3**, which carry the most risk. Complexity mix for `/estimate`: 1:0, 2:6, 3:4.