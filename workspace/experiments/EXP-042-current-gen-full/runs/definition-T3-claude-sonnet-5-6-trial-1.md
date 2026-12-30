# Definition: NZD/PHP via FastPay

## Read this first

1. **FastPay certification blocks go-live, and the discovery doesn't list it as a constraint or scope item.** It appears only under Background (clause 7.3). I have treated it as regulated constraint **C3**, added a certification story, and applied C3 to every story that triggers it. The 4–8 weeks run from application submission, so confirm whether the application has been lodged.
2. **Fallback could pay a supplier twice.** If FastPay accepts a payment but the response is lost, rerouting it to the correspondent sends it again. Idempotent submission is unconfirmed, and it would not by itself prevent duplicates across two rails. S2.3 therefore holds payments with an unknown outcome instead of rerouting them.
3. **Two scope additions need approval** from the discovery approvers: certification (S3.3) and settlement reconciliation (S3.2).
4. **The discovery is over eight months old.** Check the current status of the API spec review, network assessment, orchestration spike and certification application.

**Choices made without confirmation** (none of these is an operator approval):

| Decision | Choice |
|---|---|
| Scope | All four MVP items |
| Slicing strategy | **Walking skeleton (2)**, because this is a new integration |
| Epic grouping | Three epics |
| Corridor migration format | Migration story template (1) |
| Scope additions | Add to MVP (1) |
| Constraint trigger assignment | As shown in Step 4a |

**Not checked:** I couldn't read `architecture-guardrails.md`, `.github/standards/index.yml`, the templates or the migration scripts. No guardrail check was run, no `domain` tags were set, and story layout follows the skill's rules. I left out data-model diagrams because entity and column names must match real migrations. S1.1, S3.1 and S3.2 need them added.

**Constraint IDs**
- **C1:** NZD/PHP settlement p95 under 4 business hours
- **C2:** automatic fallback within 30 seconds of FastPay availability failure
- **C3:** FastPay scheme certification before any live volume (clause 7.3)

**Platform availability:** FastPay sandbox access is unconfirmed and production connectivity is pending. ACs below are testable against a FastPay stub. Production checks are deferred (see Decisions).

---

## Epics

### `artefacts/[feature]/epics/routing-engine.md`
**Epic 1: Programmatic corridor routing**
**Slicing strategy:** Walking skeleton
**Guardrails:** not available to this run
**Goal:** Replace static routing configuration for all 12 corridors, starting with the thinnest NZD/PHP path to FastPay. Module names below are logical, not real file paths.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Payment orchestration] --> ENGINE[Routing engine]\n    ENGINE --> RULES[Corridor rules store]\n    ENGINE --> FALLBACK[Availability and fallback control]\n    FALLBACK --> FASTPAY[FastPay adapter]\n    FALLBACK --> CORR[Correspondent adapter]\n    FASTPAY --> STATUS[Payment status tracking]\n    CORR --> STATUS\n    STATUS --> RECON[Settlement reconciliation]"}}---

Stories: S1.1, S1.2, S1.3

### `artefacts/[feature]/epics/fastpay-integration.md`
**Epic 2: FastPay integration and resilience**
**Slicing strategy:** Walking skeleton
**Guardrails:** not available to this run
**Goal:** Make the NZD/PHP FastPay path safe under success, rejection, timeout and outage.
Stories: S2.1, S2.2, S2.3

### `artefacts/[feature]/epics/assurance-and-go-live.md`
**Epic 3: Visibility, assurance and go-live**
**Slicing strategy:** Walking skeleton
**Guardrails:** not available to this run
**Goal:** Track and reconcile payments, then get certified to route live volume.
Stories: S3.1, S3.2, S3.3

---

## Stories

### S1.1 `skeleton-nzdphp-route`
**As an** International Payments Engineer, **I want** one NZD/PHP payment routed through a new routing engine to a FastPay stub, **so that** the end-to-end path needed to move **M1** is proven.

**ACs**
1. Given an NZD/PHP rule selecting FastPay in a test environment, when orchestration submits an NZD/PHP payment, then the FastPay stub receives one request with the payment's amount, beneficiary and reference.
2. Given the stub returns success, when the response is processed, then the payment record shows FastPay as the route and a completion timestamp.
3. Given a payment on another corridor, when it is submitted, then it follows its existing route and the stub receives nothing.

**Out of scope:** real FastPay endpoints, fallback, exception handling, migrating other corridors.
**Architecture constraints:** C3: this creates the routing integration to be certified. Live FastPay routing stays disabled until certification.
**Dependencies:** orchestration extension spike (confirms no full rewrite is needed).
**NFRs:** no payment data in plain-text logs.
**Complexity:** 3

### S1.2 `migrate-corridor-rules` (migration story)
**As an** International Payments Engineer, **I want** the routing rules for all 12 corridors moved from static files to the engine, **so that** routing has one controlled source and NZD/PHP can be switched to FastPay for **M1** (indirect).

**Migration ACs**
1. Given a reference set of payments covering all 12 corridors, when it is run through both the static configuration and the engine, then the route selected is identical for every payment.
2. Given a corridor is cut over, when a payment is submitted, then the engine's rule determines its route and the static file has no effect.
3. Given a cut-over corridor, when the engineer triggers rollback, then the next payment follows the static configuration.
4. Given a corridor with a missing or invalid migrated rule, when cutover is attempted, then it is refused and the corridor stays on static configuration.

**Out of scope:** changing any corridor's routing behaviour, onboarding NZD/INR or NZD/VND to FastPay.
**Architecture constraints:** none of C1–C3 apply.
**Dependencies:** S1.1.
**NFRs:** no payment lost or duplicated during cutover.
**Complexity:** 2

### S1.3 `manage-routing-rules`
**As an** International Payments Engineer, **I want** to change corridor rules without a deployment window, **so that** NZD/PHP routing can be corrected quickly to protect **M1** (indirect).

**ACs**
1. Given an authorised engineer, when they publish a valid rule change, then subsequent payments use it without a deployment or restart.
2. Given an invalid rule, when publication is attempted, then it is rejected with a reason and the current rule remains active.
3. Given any published change, when the audit history is viewed, then it shows who changed what, when, and the previous value.
4. Given an unauthorised user, when they attempt a change, then it is refused.
5. Given FastPay certification is not recorded, when a user tries to publish a live FastPay route, then it is refused.

**Out of scope:** a graphical rule editor, rate calculation.
**Architecture constraints:** C3: rule changes can enable live FastPay routing.
**Dependencies:** S1.2.
**NFRs:** authenticated, audited changes.
**Complexity:** 2

### S2.1 `fastpay-payment-submission`
**As an** SME Business Owner, **I want** my PHP supplier payment submitted through FastPay, **so that** it can settle the same day (**M1**, **M2**).

**ACs**
1. Given a valid NZD/PHP payment, when it is submitted, then the request conforms to the documented FastPay API contract and carries a unique payment reference.
2. Given a submission is retried after a network failure, when FastPay or the stub receives it, then it carries the same idempotency key as the original.
3. Given FastPay acknowledges acceptance, when the response is processed, then the FastPay transaction identifier is stored against the payment.
4. Given an invalid credential, when submission is attempted, then no payment is marked submitted and an authentication error is recorded.

**Out of scope:** FX rate changes, INR and VND, merchant portal UI.
**Architecture constraints:** C1: no batching or manual step that prevents settlement within 4 business hours. C3: API correctness is assessed in certification.
**Dependencies:** S1.1; FastPay API spec confirming idempotency. If it is unsupported, AC2 and S2.3 must be redesigned.
**NFRs:** encrypted transport; credentials held in a secrets store.
**Complexity:** 3

### S2.2 `fastpay-exception-handling`
**As an** FX Operations Analyst, **I want** rejected, timed-out and unknown-outcome payments handled distinctly, **so that** exceptions are resolved before they breach **M1**.

**ACs**
1. Given FastPay rejects a payment, when the response is processed, then the payment is marked rejected with the reason code and is not automatically resubmitted.
2. Given a submission times out, when the outcome cannot be established, then the payment is marked unknown and is not sent by any other route.
3. Given an unknown payment, when a later status check or notification confirms the outcome, then the status updates to match it.
4. Given a payment remains unknown past the configured threshold, when the threshold passes, then it appears in an operations exception queue.

**Out of scope:** automated repair of beneficiary data, refunds.
**Architecture constraints:** C1: the unknown threshold must leave time to resolve within 4 business hours. C3: exception handling is assessed in certification.
**Dependencies:** S2.1.
**NFRs:** every state transition audited.
**Complexity:** 3

### S2.3 `automatic-correspondent-fallback`
**As an** SME Business Owner, **I want** payments to go through the existing correspondent when FastPay is unavailable, **so that** my payment still goes out. This protects **M2** (indirect). Fallback payments settle in about 3 business days, so it does not improve M1.

**ACs**
1. Given FastPay becomes unavailable, when 30 seconds have elapsed from the start of the failure, then new NZD/PHP payments route to the correspondent without manual action.
2. Given a payment FastPay definitely did not receive, when fallback is active, then it is sent once through the correspondent.
3. Given a payment whose FastPay outcome is unknown, when fallback activates, then it is held for status confirmation and not sent to the correspondent.
4. Given fallback is active, when FastPay meets the configured recovery criteria, then new payments return to FastPay and already-rerouted payments are not resubmitted.
5. Given fallback activates or ends, when the change occurs, then operations receive an alert.

**Out of scope:** fallback for other corridors, a second real-time provider.
**Architecture constraints:** C2: 30-second activation. C3: exception handling is assessed in certification.
**Dependencies:** S2.1, S2.2. "Unavailable" and recovery criteria need agreed definitions.
**NFRs:** no duplicate payments under any failure mode.
**Complexity:** 3

### S3.1 `per-corridor-payment-status`
**As an** FX Operations Analyst, **I want** real-time status of in-flight payments by corridor, **so that** delays are visible and **M1** can be measured.

**ACs**
1. Given payments in flight on several corridors, when the analyst filters by corridor, then each payment shows its current status, route and elapsed business time.
2. Given a status event is received, when the analyst next queries, then the new status is shown within the agreed freshness limit (proposed: 10 seconds).
3. Given completed NZD/PHP payments, when the M1 report is run, then it gives p95 submission-to-completion time in business hours, split by FastPay and fallback route.
4. Given an NZD/PHP payment approaches the 4-hour limit, when the warning threshold passes, then it is flagged.

**Out of scope:** merchant portal visibility, historical analytics beyond M1.
**Architecture constraints:** C1: the business-hours calendar, timezone and start and end events must be defined. C3: FastPay status handling is part of the certified integration.
**Dependencies:** S1.2, S2.1. For correspondent-routed corridors, status is limited to what the correspondent supplies.
**NFRs:** role-based access; freshness limit as in AC2.
**Complexity:** 2

### S3.2 `fastpay-settlement-reconciliation` (scope addition)
**As an** FX Operations Analyst, **I want** FastPay settlements reconciled against our payment records, **so that** completion times used for **M1** are accurate and certification can pass.

**ACs**
1. Given a FastPay settlement report, when reconciliation runs, then each matching payment is marked reconciled.
2. Given a mismatch in amount, status or presence on either side, when reconciliation runs, then an exception is raised identifying the difference.
3. Given the same report is processed twice, when the second run completes, then no record or exception is duplicated.
4. Given a payment rerouted to the correspondent also appears in a FastPay report, when reconciliation runs, then a possible duplicate alert is raised.

**Out of scope:** correspondent reconciliation changes, general ledger redesign.
**Architecture constraints:** C3: reconciliation procedures are explicitly assessed.
**Dependencies:** S2.1; FastPay settlement report specification.
**NFRs:** auditable exception history. Retention period not defined.
**Complexity:** 2

### S3.3 `fastpay-certification-and-enablement` (scope addition)
**As an** International Payments Engineer, **I want** FastPay certification obtained and enforced before live routing, **so that** NZD/PHP can legally go live and deliver **M1** and **M2**.

**ACs**
1. Given the application is prepared, when it is submitted, then the submission date and FastPay's acknowledgement are recorded.
2. Given FastPay's assessment, when it concludes, then written results are on file for API correctness, reconciliation and exception handling.
3. Given certification is not recorded, when a live NZD/PHP payment is submitted, then it goes to the correspondent and none reaches FastPay.
4. Given certification is recorded, when an authorised user enables the FastPay route, then the enablement is audited with a reference to the certificate.

**Out of scope:** certification for INR or VND, production network build.
**Architecture constraints:** C3: this story satisfies clause 7.3.
**Dependencies:** S1.3, S2.1–S2.3, S3.1, S3.2 for assessment. **Submit the application (AC1) as soon as FastPay will accept it, without waiting for the build.**
**NFRs:** certification evidence retained.
**Complexity:** 2

---

## Step 4a: Regulated constraint propagation

| Constraint | Triggering stories | Excluded |
|---|---|---|
| C3 (contractual third-party process gate) | S1.1, S1.3, S2.1, S2.2, S2.3, S3.1, S3.2, S3.3 | S1.2: moves existing rules without changing behaviour or enabling FastPay |

C3 is present in the Architecture Constraints of all eight triggering stories. C1 and C2 are performance requirements, not regulated gates.

**Proposed discovery amendment:**
- Add to Constraints: "FastPay scheme certification is required before any live volume (clause 7.3); allow 4–8 weeks from application."
- Add to MVP scope: "FastPay certification" and "FastPay settlement reconciliation".

## Coverage matrix (for `benefit-metric.md`)

| Metric | Stories that move or enable it |
|---|---|
| M1 settlement latency | S1.1, S1.2, S1.3, S2.1, S2.2, S3.1, S3.2, S3.3 |
| M2 SME volume +10% | S2.1, S2.3, S3.3 |

There are no metric gaps or unlinked stories, though several links are indirect.

- **Missing metric:** "zero payment failures due to FastPay outage" is a discovery success indicator with no benefit metric. I recommend adding it as M3.
- **M2 attribution:** it needs a recorded baseline. Growth may not be attributable to this one corridor.

## Scope accumulator

| Measure | Result |
|---|---|
| MVP items / stories | 4 / 9 |
| MVP items covered | 4 of 4 |
| Scope additions | 2 (**proposed, not approved**) |
| Deferred / unlinked stories | 0 / 0 |
| Ratio | 2.25 |

⚠️ **The ratio exceeds 1.5 with unapproved additions.** Most of it comes from several stories per MVP item. S3.2 and S3.3 are real growth: update the discovery to include them (option 1). Both are needed for go-live.

## `artefacts/[feature]/nfr-profile.md`

**Status:** Draft, awaiting confirmation

| Area | Requirement |
|---|---|
| Performance | C1; C2; status freshness of 10 seconds (proposed) |
| Security | Encrypted transport, managed secrets, authorised and audited rule changes, no payment data in plain-text logs |
| Integrity | No duplicate or lost payments |
| Data classification | Confidential (my inference) |
| Data residency | Not defined |
| Availability SLA | Not defined |
| Compliance | FastPay scheme rules clause 7.3 (**human sign-off required before DoR**) |

**Question for compliance:** the discovery says nothing about AML/CFT, sanctions screening or privacy obligations. Confirm that existing controls apply to the FastPay route.

## Decisions (for `decisions.md`, source: agent-auto)

- **SCOPE:** certification and reconciliation proposed as MVP additions; approval pending.
- **SCOPE:** testing against the FastPay sandbox is deferred until access is confirmed. Revisit when access is granted.
- **SCOPE:** production checks (live latency, fallback verification in production) are deferred until DMZ connectivity and certification are in place. Revisit when both are met.
- **SCOPE:** C3 trigger assignment as in Step 4a, with S1.2 excluded.
- **DESIGN:** unknown-outcome payments are never automatically rerouted.

**Capture log:** contractual gates can sit in discovery Background text; check it as well as Constraints.

## State update: not written

**Pipeline state has not been updated**, no files were saved and no timing record was appended, because I have no file tools. Apply this to `.github/pipeline-state.json`, setting `updatedAt` when you do:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "walking-skeleton",
  "epics": [
    {"slug":"routing-engine","name":"Programmatic corridor routing","status":"not-started","stories":[
      {"slug":"skeleton-nzdphp-route","name":"NZD/PHP walking skeleton","stage":"definition","health":"green"},
      {"slug":"migrate-corridor-rules","name":"Migrate corridor rules","stage":"definition","health":"green"},
      {"slug":"manage-routing-rules","name":"Manage routing rules","stage":"definition","health":"green"}]},
    {"slug":"fastpay-integration","name":"FastPay integration and resilience","status":"not-started","stories":[
      {"slug":"fastpay-payment-submission","name":"FastPay payment submission","stage":"definition","health":"green"},
      {"slug":"fastpay-exception-handling","name":"FastPay exception handling","stage":"definition","health":"green"},
      {"slug":"automatic-correspondent-fallback","name":"Automatic correspondent fallback","stage":"definition","health":"green"}]},
    {"slug":"assurance-and-go-live","name":"Visibility, assurance and go-live","status":"not-started","stories":[
      {"slug":"per-corridor-payment-status","name":"Per-corridor payment status","stage":"definition","health":"green"},
      {"slug":"fastpay-settlement-reconciliation","name":"Settlement reconciliation","stage":"definition","health":"green"},
      {"slug":"fastpay-certification-and-enablement","name":"Certification and enablement","stage":"definition","health":"green"}]}
  ]
}
```

Also set `metrics[].contributingStories` from the coverage matrix. Seed `guardrails[]` from the guardrails registry, or `[]` if there is none.

**Next:** run `/review`. `/estimate` and the learnings entry are skipped for now.