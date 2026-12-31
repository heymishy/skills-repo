# Definition: Payment Card Tokenisation

**7 stories in 2 epics, sliced risk-first.** I have no file access in this run, so nothing has been saved. The artefacts below are ready to save at the paths shown.

## Needs a decision first

1. **The MVP probably cannot reach M1 or M2 alone.** Bulk migration of historical PANs is out of scope, so raw PANs stay in the core banking database. That database, and systems connected to it, would normally stay in PCI DSS scope. The targets of ≤ 3 systems and ≤ £60k therefore probably depend on the migration project.
   - *Recommended:* keep migration out of the MVP, get the QSA's written view on residual scope before build, and tie the target dates to migration if the QSA agrees. *Owners: Jane Smith, Tom Jones.*
2. **"No PAN held in application memory" conflicts with detokenising at payment submission.** Whatever detokenises must briefly hold the PAN, as must the capture endpoint.
   - *Interpretation used:* only those two components may handle a PAN, for a single request, with no storage, caching or queuing. Both probably remain in scope.
3. **Two additions to MVP scope need approval:** S1.2 (network isolation) and S2.4 (go-live gate).
4. **The compliance route is ambiguous.** SAQ D is a self-assessment, while an external QSA assessment normally produces a Report on Compliance. The Compliance Manager should confirm which is required.
5. **The network assumption may be out of date.** It relies on Q3 capacity, and Q3 2026 has passed.

## Entry check and choices

| Check | Result |
|---|---|
| Discovery | ✅ Approved; 4 MVP items, 3 personas |
| Benefit metrics | ✅ Active; 2 metrics with targets |
| Reference materials | None supplied |
| Architecture guardrails | ⚠️ Not supplied, so not checked |
| Standards domains | ⚠️ `index.yml` not supplied, so `domain` is omitted from stories |

| Choice | Taken | Reason |
|---|---|---|
| Slicing strategy | **4: Risk-first** | Idempotency, latency and network isolation are all unverified and could invalidate the design |
| Epic grouping | 2 epics | Separates proving the vault from changing the payment flow |
| Scope additions | **1: Add to MVP scope** | Neither can be omitted without breaching a constraint or relying on an unresolved assumption |

---

## Epic 1: Prove and connect the token vault

`artefacts/payment-card-tokenisation/epics/e1-vault-foundation.md`

- **Goal:** TrustVault's behaviour is proven, and the platform can reach it through an isolated, authenticated path.
- **Slicing strategy:** Risk-first
- **Metrics:** M1, M2
- **Stories:** S1.1, S1.2, S1.3
- **Out of scope:** Changes to live card capture or payment submission (Epic 2)
- **Guardrails:** Not available at definition

**Program Design** (logical module names, because the repository was not supplied):

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    CAPTURE[Card capture endpoint]\n    SUBMIT[Payment submission component]\n    CLIENT[TrustVault client]\n    AUDIT[Token operation audit writer]\n    GATE[Production activation gate]\n    STORE[(Core banking database)]\n    VAULT[TrustVault API via isolated subnet]\n    GATE --> CAPTURE\n    GATE --> SUBMIT\n    CAPTURE -->|tokenise| CLIENT\n    SUBMIT -->|detokenise| CLIENT\n    CAPTURE -->|token only| STORE\n    STORE -->|token only| SUBMIT\n    CLIENT --> AUDIT\n    CLIENT --> VAULT"}}---
```

### S1.1: Verify TrustVault idempotency and latency

`stories/s1-1-verify-vault-behaviour.md` · Complexity 2

**As a** Payments Engineer, **I want** evidence of how TrustVault behaves on repeat calls and under load, **so that** the design that reduces audit scope (M1) does not rest on unverified assumptions.

**Acceptance criteria**
- **AC1:** Given a synthetic PAN, when it is tokenised 100 times, including concurrent calls, then the report records whether every call returned the same token.
- **AC2:** Given an agreed peak-load profile, when detokenise is load-tested in the TrustVault sandbox, then the report states p50, p95 and p99 latency and marks the 50ms p99 assumption as met or not met.
- **AC3:** Given either assumption fails, when the report is published, then `decisions.md` contains a design decision naming the affected stories and the chosen response.
- **AC4:** Given the test data set, when it is inspected, then it contains only synthetic PANs.

**Out of scope:** Production-endpoint load testing (deferred under D2-platform); assessing alternative vendors.
**Architecture constraints:** C2: < 200ms additional p99 latency. Regulated-gate exclusion recorded in Step 4a.
**Dependencies:** Upstream: none. `[External: TrustVault sandbox access and API documentation, not yet confirmed]`
**NFRs:** Peak-load profile agreed before testing.

### S1.2: Isolate the network path to TrustVault

`stories/s1-2-isolate-vault-network.md` · Complexity 2

> ⚠️ **SCOPE NOTE:** This was a discovery assumption, not an MVP item. Without isolation, more systems may remain connected to the cardholder data environment. **Option 1 taken, pending approval.**

**As a** Payments Compliance Manager, **I want** vault traffic confined to a dedicated subnet, **so that** connected systems can be argued out of audit scope (M1).

**Acceptance criteria**
- **AC1:** Given an authorised workload in the dedicated subnet, when it connects to TrustVault on the approved port, then the connection succeeds over TLS 1.2 or higher.
- **AC2:** Given a workload outside the subnet, when it attempts to reach TrustVault, then the connection is refused and the attempt is recorded.
- **AC3:** Given a workload in the subnet, when it attempts to reach an unapproved destination, then the connection is refused.
- **AC4:** Given the deployed rules, when they are compared with the approved network diagram, then every permitted flow appears on the diagram with a business reason.

**Out of scope:** Segmentation of systems that do not communicate with TrustVault.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** C2: < 200ms additional p99 latency.
**Dependencies:** Upstream: none. `[External: network team capacity, not yet confirmed]`
**NFRs:** Default-deny rules; network changes are traceable to an approver.

### S1.3: Connect securely to the TrustVault API

`stories/s1-3-trustvault-client.md` · Complexity 2

**As a** Payments Engineer, **I want** one authenticated integration for tokenise and detokenise calls, **so that** PAN handling stays in a small, assessable surface (M1).

**Acceptance criteria**
- **AC1:** Given valid credentials and a synthetic PAN, when tokenise is called, then a token is returned that does not contain the full PAN.
- **AC2:** Given a valid token and an authorised caller, when detokenise is called, then the original synthetic PAN is returned.
- **AC3:** Given a caller other than the payment submission component, when it requests detokenisation, then the request is refused and no PAN is returned.
- **AC4:** Given TrustVault times out or returns an error, when either operation is called, then the caller receives a defined failure within the configured timeout.
- **AC5:** Given successful and failed calls with debug logging enabled, when all logs and error responses are scanned, then no full PAN is found.

**Out of scope:** Multi-vendor abstraction; bulk tokenisation; a fallback that stores PANs locally.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** **C3: No PAN in logs, errors or debug output. This story's implementation scope falls within this regulated constraint.** C2: < 200ms additional p99 latency.
**Dependencies:** Upstream: `s1-1-verify-vault-behaviour`, `s1-2-isolate-vault-network`
**NFRs:** Credentials held in an approved secret store and rotatable without a code change.

---

## Epic 2: Process payments without storing new PANs

`artefacts/payment-card-tokenisation/epics/e2-pan-free-payments.md`

- **Goal:** New card payments use tokens from capture to submission, with auditable operations and a controlled go-live.
- **Slicing strategy:** Risk-first
- **Metrics:** M1, M2
- **Stories:** S2.1, S2.2, S2.3, S2.4
- **Out of scope:** Mobile SDK, refunds, chargebacks, merchant portal, historical PAN migration
- **Guardrails:** Not available at definition

### S2.1: Tokenise cards at capture

`stories/s2-1-tokenise-at-capture.md` · Complexity 3

**As a** Payments Engineer, **I want** each newly captured PAN replaced with a token before anything is stored, **so that** new card records stop adding systems to audit scope (M1).

**Acceptance criteria**
- **AC1:** Given a valid card submission, when capture succeeds, then the stored record contains the token and no full PAN.
- **AC2:** Given a completed capture, when the database, queues, caches and temporary files are scanned for the submitted synthetic PAN, then no match is found.
- **AC3:** Given TrustVault is unavailable, when a card is submitted, then capture fails with a retryable error and neither a card record nor a PAN is stored.
- **AC4:** Given successful, invalid and failed submissions with debug logging enabled, when logs and responses are scanned, then no full PAN is found.
- **AC5:** Given the agreed peak load, when cards are captured, then tokenisation adds < 150ms at p99.

*AC5 is a proposed split of C2: 200ms total less the 50ms detokenise assumption. Revisit after S1.1.*

**Out of scope:** Historical PANs already stored; mobile SDK capture changes.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** **C3: No PAN in logs, errors or debug output. This story's implementation scope falls within this regulated constraint.** C2: < 200ms additional p99 latency.
**Dependencies:** Upstream: `s1-1-verify-vault-behaviour`, `s1-3-trustvault-client`, `s2-3-audit-token-operations`
**NFRs:** Fail closed; TLS on all PAN-bearing connections.
**Data Model:** ⚠️ Marker withheld. This story changes an existing card or payment table, but its real name and columns were not supplied. Add the diagram from the migration files before `/review`.

### S2.2: Detokenise only at payment submission

`stories/s2-2-detokenise-at-submission.md` · Complexity 3

**As a** Payments Engineer, **I want** the PAN retrieved only by the payment submission component, **so that** other payment systems can be removed from audit scope (M1).

**Acceptance criteria**
- **AC1:** Given a payment with a valid token, when it is submitted, then the processor receives the correct card details and the payment result is returned.
- **AC2:** Given a submitted payment, when messages to all other application components are inspected, then they contain only the token.
- **AC3:** Given a completed or failed submission, when databases, queues, caches, temporary files, logs and error responses are scanned, then no full PAN is found.
- **AC4:** Given detokenisation fails, when a payment is submitted, then nothing is sent to the processor and the payment shows a defined failure status.
- **AC5:** Given a historical record with no token, when it is submitted, then the existing payment path handles it unchanged and no detokenise call is made.
- **AC6:** Given the agreed peak load, when payments run from capture to submission, then tokenise and detokenise together add < 200ms at p99.

**Out of scope:** Refunds and chargebacks; removing the legacy path for historical records, which depends on bulk migration.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** **C3: No PAN in logs, errors or debug output. This story's implementation scope falls within this regulated constraint.** C2: < 200ms additional p99 latency.
**Dependencies:** Upstream: `s1-3-trustvault-client`, `s2-1-tokenise-at-capture`, `s2-3-audit-token-operations`
**NFRs:** PAN retained only for the submission request; crash dumps disabled or protected for this component.

### S2.3: Audit every token operation

`stories/s2-3-audit-token-operations.md` · Complexity 2

**As a** Payments Compliance Manager, **I want** a record of who performed each token operation, when, and its outcome, **so that** the QSA can verify the reduced scope (M1) with less chargeable evidence-gathering (M2).

**Acceptance criteria**
- **AC1:** Given a successful tokenise or detokenise operation, when its audit record is viewed, then it shows caller identity, operation, UTC timestamp and outcome.
- **AC2:** Given a failed or refused operation, when its audit record is viewed, then it shows the same fields and a failure reason.
- **AC3:** Given an audit record cannot be written, when an operation is requested, then the operation fails and no token or PAN is returned to the caller.
- **AC4:** Given an application or standard operator account, when it attempts to edit or delete an audit record, then the attempt is refused.
- **AC5:** Given a set of test operations, when all audit records are scanned, then no full PAN is found.

**Out of scope:** Audit dashboards; alerting; logging of unrelated payment events.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** **C3: No PAN in logs, errors or debug output. This story's implementation scope falls within this regulated constraint.** C2: < 200ms additional p99 latency, including audit writes.
**Dependencies:** Upstream: `s1-3-trustvault-client`
**NFRs:** Retention of 12 months, with 3 months immediately available (PCI DSS 10.5.1; Compliance to confirm).

**Reuse check (ADR-026):** Does an existing audit entity already cover this concept? **Taken: proceed as new**, because no schema was supplied. Check for an existing audit table before build. Names below are proposed.

```
---CANVAS-JSON: {"type":"data-model","title":"As designed: Token operation audit","content":{"mermaid":"erDiagram\n    TOKEN_OPERATION_AUDIT {\n        uuid id PK\n        text actor_id\n        text operation\n        timestamptz occurred_at\n        text outcome\n        text failure_reason\n    }"}}---
```

### S2.4: Block go-live until QSA sign-off is recorded

`stories/s2-4-qsa-go-live-gate.md` · Complexity 2

> ⚠️ **SCOPE NOTE:** This comes from Constraint 1, not the MVP list. Without it, no story owns the go-live gate. **Option 1 taken, pending approval.**

**As a** Payments Compliance Manager, **I want** production activation blocked until QSA sign-off is recorded, **so that** the reduced scope is formally accepted (M1) and can support a lower audit fee (M2).

**Acceptance criteria**
- **AC1:** Given no QSA sign-off is recorded, when someone attempts production activation, then it is refused with the missing approval named.
- **AC2:** Given sign-off is recorded with assessor, date and document reference, when an authorised person activates tokenisation, then activation succeeds and the approver is recorded.
- **AC3:** Given an unauthorised user, when they attempt to record sign-off or activate tokenisation, then the action is refused.
- **AC4:** Given the evidence pack is assembled, when it is checked against the QSA's agreed evidence list, then each item has a document or a named owner for the gap.
- **AC5:** Given the evidence pack, when it is reviewed, then it contains a before-and-after system inventory against the 14-system baseline and no full PAN.

**Out of scope:** The QSA's assessment itself; negotiating audit fees; historical PAN remediation.
**Architecture constraints:** **C1: PCI DSS QSA sign-off before production go-live. This story's implementation scope falls within this regulated gate.** **C3: No PAN in logs, errors or debug output. This story's implementation scope falls within this regulated constraint.**
**Dependencies:** Upstream: `s1-2-isolate-vault-network`, `s2-1-tokenise-at-capture`, `s2-2-detokenise-at-submission`, `s2-3-audit-token-operations`. `[External: QSA engagement and evidence list, not yet confirmed]`
**NFRs:** Separate people record sign-off and activate production.

**Delivery order:** S1.1 and S1.2 → S1.3 → S2.3 → S2.1 → S2.2 → S2.4. All internal dependencies resolve.

---

## Regulated constraint check (Step 4a)

| Constraint | Triggering stories | Excluded stories |
|---|---|---|
| **C1:** QSA sign-off (process gate) | S1.2, S1.3, S2.1, S2.2, S2.3, S2.4 | S1.1: validation only, no production component |
| **C3:** No PAN in output (technical requirement, treated as PCI-related) | S1.3, S2.1, S2.2, S2.3, S2.4 | S1.1: synthetic PANs only; S1.2: no application code or logs |

✅ Every triggering story carries its constraint. Constraints checked: 2. Later fixes needed: 0. Exclusions: 3, pending operator confirmation. C2 is a performance limit, not a regulated constraint.

## Benefit coverage

| Metric | Stories that move it | Assessment |
|---|---|---|
| **M1:** ≤ 3 systems | S1.1, S1.2, S1.3, S2.1, S2.2, S2.3, S2.4 | ⚠️ Covered, but target at risk while historical PANs remain |
| **M2:** ≤ £60k | S2.3, S2.4 directly; the rest through M1 | ⚠️ Same risk; fee also depends on QSA pricing |

There are no orphaned metrics or unlinked stories. However, discovery expects the M1 reduction within 6 months of go-live, while M1 is measured at the next annual audit, which could be later. I recommend an interim QSA scope confirmation at 6 months.

## Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Tokenise at capture | S2.1 |
| 2. TrustVault integration | S1.1, S1.3 |
| 3. Detokenise at point of use | S2.2 |
| 4. Audit logging | S2.3 |
| Additions | S1.2, S2.4 |

⚠️ **SCOPE DRIFT DETECTED:** 7 stories for 4 MVP items gives a ratio of **1.75**, with 2 additions not yet approved. **Option 1 taken: intentional growth.** Proposed discovery additions:

> 5. Isolate the network path between the application tier and TrustVault.
> 6. Enforce recorded QSA sign-off before production activation.

## NFR profile

`artefacts/payment-card-tokenisation/nfr-profile.md` · **Status: Draft, human sign-off required before DoR**

| Area | Requirement |
|---|---|
| Performance | < 200ms combined additional p99 latency; detokenise < 50ms p99 (unverified assumption) |
| Security | No PAN in output; TLS 1.2+; restricted detokenisation; default-deny network; managed credentials |
| Data classification | Restricted (proposed) |
| Data residency | Not defined; confirm TrustVault's storage location |
| Availability SLA | Not defined; needed because a vault outage stops new card capture |
| Audit retention | 12 months, 3 immediately available (PCI DSS 10.5.1; to confirm) |
| Compliance | PCI DSS; assessment route to confirm |

## Entries for `decisions.md`

| Type | Decision | Revisit trigger |
|---|---|---|
| DESIGN | Risk-first slicing | S1.1 disproves an assumption |
| DESIGN | Only capture and submission components may handle a PAN | QSA or TrustVault offers a route that avoids this |
| DESIGN | Vault or audit failure stops the operation | Availability SLA is agreed |
| SCOPE | Add S1.2 and S2.4 to the MVP | Approvers reject either addition |
| SCOPE | Defer production-endpoint latency AC; access is not confirmed | Reinstate when production vault access is available in the delivery context |
| SCOPE | QSA sign-off is an external gate, not a story AC | QSA is engaged |
| ASSUMPTION | TrustVault sandbox is available for S1.1 and S1.3 | Access is refused; defer the affected ACs |
| RISK | Historical PANs may prevent M1 and M2 | QSA gives a written scope view |
| SCOPE | C1 and C3 trigger assignments and exclusions, as listed in Step 4a | A story's scope changes |

## Pipeline state

**Not updated:** merge this into the feature's entry in `.github/pipeline-state.json`. The timing record was also not written.

```json
{
  "stage": "definition",
  "health": "green",
  "updatedAt": "2026-12-31",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "epics": [
    {
      "slug": "e1-vault-foundation",
      "name": "Prove and connect the token vault",
      "status": "not-started",
      "stories": [
        { "slug": "s1-1-verify-vault-behaviour", "name": "Verify TrustVault idempotency and latency", "stage": "definition", "health": "green" },
        { "slug": "s1-2-isolate-vault-network", "name": "Isolate the network path to TrustVault", "stage": "definition", "health": "green" },
        { "slug": "s1-3-trustvault-client", "name": "Connect securely to the TrustVault API", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "e2-pan-free-payments",
      "name": "Process payments without storing new PANs",
      "status": "not-started",
      "stories": [
        { "slug": "s2-1-tokenise-at-capture", "name": "Tokenise cards at capture", "stage": "definition", "health": "green" },
        { "slug": "s2-2-detokenise-at-submission", "name": "Detokenise only at payment submission", "stage": "definition", "health": "green" },
        { "slug": "s2-3-audit-token-operations", "name": "Audit every token operation", "stage": "definition", "health": "green" },
        { "slug": "s2-4-qsa-go-live-gate", "name": "Block go-live until QSA sign-off is recorded", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

For metric backfill, set `contributingStories` on both M1 and M2 to all seven slugs, merging with any existing values. Seed `guardrails` from the registry if that file exists.

## Completion

**Definition is drafted, with open decisions.**

- **Stories:** 7 across 2 epics (complexity 2: 5 stories; complexity 3: 2 stories)
- **Scope check:** ⚠️ 2 additions need approval
- **NFR profile:** ⚠️ Drafted; needs sign-off
- **Learning for `workspace/learnings.md`:** When historical data migration is deferred, check that scope-reduction metrics are still achievable before approving discovery.

**Next:** resolve the first decision with the QSA, save the artefacts, add S2.1's data model, then run `/estimate` followed by `/review`, starting with S2.1 and S2.2.