# Definition: Payment Card Tokenisation

**8 stories in 2 epics, covering all 4 MVP items.** I have no file access in this run, so nothing is saved and `pipeline-state.json` is not updated. The artefacts are below with their target paths.

**Resolve these before Epic 2 is built:**

1. **M1 (≤ 3 systems) may be unreachable with this MVP.** Historical PAN migration is out of scope, so the core banking database will still hold raw PANs after go-live. That database, and systems connected to it, would normally stay in PCI DSS scope, which also puts M2 at risk. Story 1.1 gets the QSA's written position first.
2. **Cards captured before go-live have no token.** They stay on the existing raw-PAN payment path until migrated.
3. **All three discovery assumptions are unverified.** The network assumption relied on Q3 capacity. If that meant Q3 2026, it has passed, with no outcome recorded.

## Choices made for you

| Step | Choice | Reason |
|---|---|---|
| Slicing strategy | 4, risk-first | Three unverified assumptions and one threat to the primary metric |
| Epic structure | As proposed | De-risk first, then build and activate |
| Scope notes (1.1, 1.3, 2.5) | 1, add to MVP | Each comes from a discovery constraint, assumption or metric |
| Story 2.5 format | 2, keep standard format | It switches new captures over, but moves no data |
| Regulated constraint triggers | As tabled in Step 4a | Operator confirmation is still needed |
| Scope accumulator | 1, intentional growth | See Step 6 |
| NFR profile | Drafted, not confirmed | Named regulatory clauses need human sign-off |
| Learnings and `/estimate` | Skip | `/estimate` is a separate skill run |

**Not checked, because the files were not supplied:**
- `.github/architecture-guardrails.md`
- `.github/standards/index.yml`, so no `domain` tags are set
- The `reference/` folder
- The repo's migration files and story templates

---

# Epic 1: Prove the scope case and the vault

`artefacts/payment-card-tokenisation/epics/epic-1-prove-scope-and-vault.md`

**Slicing strategy:** Risk-first
**Goal:** Confirm that tokenisation can deliver the scope reduction, and that TrustVault and the network path behave as assumed, before building the card flow.
**Metrics:** M1, M2
**Stories:** 1.1, 1.2, 1.3
**Out of scope:** Changes to the live card flow
**Guardrails:** Not available for this run

The program design below shows logical components. Replace the names with real module paths once checked against the repo.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    CAPTURE[Card capture endpoint]\n    SUBMIT[Payment submission]\n    SWITCH[Activation switch]\n    CLIENT[TrustVault client]\n    AUDIT[Audit event writer]\n    REDACT[PAN redaction filter]\n    LOGS[Application logs]\n    SUBNET[Dedicated subnet]\n    VAULT[TrustVault API]\n    DB[Core banking database]\n    PROC[Payment processor]\n    CAPTURE --> SWITCH\n    SWITCH --> CLIENT\n    CAPTURE -->|token only| DB\n    SUBMIT -->|reads token| DB\n    SUBMIT --> CLIENT\n    SUBMIT --> PROC\n    CLIENT --> AUDIT\n    CLIENT --> SUBNET\n    SUBNET --> VAULT\n    CAPTURE --> REDACT\n    SUBMIT --> REDACT\n    CLIENT --> REDACT\n    REDACT --> LOGS"}}---

---

## Story 1.1: Agree the post-tokenisation audit scope with the QSA

`stories/1-1-agree-audit-scope.md`

**As a** Payments Compliance Manager,
**I want** the QSA's written position on which of the 14 systems leave scope after go-live,
**So that** we know whether M1 (≤ 3 systems) is achievable before paying for the build.

**Metrics:** M1 directly; M2, because audit cost follows scope.

> ⚠️ **SCOPE NOTE:** Not in the discovery MVP. Needed because deferring historical PANs may defeat M1. Choice: 1, add to MVP.

**Architecture constraints:** None triggered (documentation only).
**Dependencies:** None

**Acceptance criteria**
1. **Given** the 14 systems in the current audit scope, **when** the scope map is reviewed, **then** each system is marked "leaves scope", "stays in scope" or "undetermined", with a reason.
2. **Given** historical raw PANs remain in the core banking database, **when** the scope map is reviewed, **then** it lists every system that stays in scope because of them.
3. **Given** the completed map, **when** it is submitted to the QSA, **then** the QSA's written response is attached and states an expected in-scope system count.
4. **Given** the QSA's expected count exceeds 3, **when** the result is recorded, **then** `decisions.md` contains a decision by the discovery approvers to bring migration forward, re-date M1 or accept a revised target.

**Out of scope:** Migrating historical PANs; the formal QSA assessment (2.5).
**NFRs:** The scope map contains no PANs.
**Complexity:** 2 | **Scope stability:** Unstable

---

## Story 1.2: Verify TrustVault behaviour against our assumptions

`stories/1-2-verify-trustvault.md`

**As a** Payments Engineer,
**I want** evidence of TrustVault's idempotency, latency and failure behaviour,
**So that** the design that removes PANs from our systems (M1) rests on tested behaviour.

**Metric:** M1
**Architecture constraints:** C2 (< 200ms additional latency at p99). C1 and C3 are not triggered: this is validation only, using synthetic PANs.
**Dependencies:** None in the story set. **Start condition:** TrustVault sandbox access, which the discovery does not confirm.

**Acceptance criteria**
1. **Given** a synthetic PAN, **when** it is tokenised twice in the sandbox, **then** the report records whether both calls returned the same token and cites the relevant TrustVault documentation.
2. **Given** an agreed load profile based on peak payment volume, **when** it runs against the sandbox, **then** the report states p50, p95 and p99 latency separately for tokenise and detokenise.
3. **Given** invalid credentials, a malformed PAN, an unknown token and a rate-limited call, **when** each is sent, **then** the report records the response code and body for each.
4. **Given** idempotency is unsupported or sandbox detokenise p99 is 50ms or more, **when** the report is completed, **then** `decisions.md` records the design response before Story 2.2 starts.

**Deferred by the platform-availability gate:** p99 latency against the production vault endpoint. See SCOPE-4.

**Out of scope:** Production load testing; comparing other vendors; production client code.
**NFRs:** Synthetic PANs only; credentials held in the approved secrets store.
**Complexity:** 2 | **Scope stability:** Unstable

---

## Story 1.3: Isolate the network path to TrustVault

`stories/1-3-isolate-network-path.md`

**As a** Payments Engineer,
**I want** TrustVault traffic confined to a dedicated subnet,
**So that** systems outside that path can be argued out of audit scope (M1).

**Metric:** M1

> ⚠️ **SCOPE NOTE:** Listed in discovery as an assumption, not an MVP item. Needed because segmentation supports the scope reduction. Choice: 1, add to MVP.

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.

**Dependencies:** `[External: network team capacity — NOT yet confirmed by operator]`

**Acceptance criteria**
1. **Given** a permitted application host, **when** it connects to TrustVault, **then** the connection succeeds through the dedicated subnet.
2. **Given** a host not on the permitted list, **when** it attempts to reach TrustVault or the subnet, **then** the connection is refused and the attempt is logged.
3. **Given** a host in the dedicated subnet, **when** it attempts an outbound connection to an unapproved destination, **then** the connection is refused.
4. **Given** the deployed rules, **when** they are compared with the approved network diagram, **then** every rule has a documented purpose and no undocumented rule exists.

**Out of scope:** Segmenting the rest of the payment platform; live card traffic.
**NFRs:** TLS 1.2 or higher to TrustVault; rules held in version control.
**Complexity:** 2 | **Scope stability:** Unstable

---

# Epic 2: Tokenised card flow and activation

`artefacts/payment-card-tokenisation/epics/epic-2-tokenised-card-flow.md`

**Slicing strategy:** Risk-first
**Goal:** New card captures store only tokens, payments detokenise only at submission, every operation is audited, and nothing goes live without QSA sign-off.
**Metrics:** M1, M2
**Stories:** 2.1 to 2.5
**Entry gate:** 1.1 and 1.2 complete, with any resulting decisions made
**Out of scope:** Mobile SDK, refunds and chargebacks, merchant portal, bulk historical migration
**Guardrails:** Not available for this run

---

## Story 2.1: Keep PANs out of logs, errors and debug output

`stories/2-1-prevent-pan-leakage.md`

**As a** Payments Compliance Manager,
**I want** PANs blocked from all diagnostic output,
**So that** logging systems are not pulled back into audit scope (M1).

**Metric:** M1 (covers MVP item 1; logs are a form of application storage)

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.
- C3: No PAN in application logs, error messages or debug output at any point.

**Dependencies:** None

**Acceptance criteria**
1. **Given** a synthetic PAN written plain, with spaces or with hyphens, **when** it is passed to the application logger at any log level, **then** the output does not contain the full PAN.
2. **Given** a card request that triggers a validation failure or unhandled exception, **when** the response and stack trace are inspected, **then** neither contains the full PAN.
3. **Given** the automated card-flow test suite has run with debug logging on, **when** all captured output is scanned for the synthetic PANs used, **then** there are zero matches.
4. **Given** a code change that logs a synthetic PAN, **when** the build pipeline runs, **then** the build fails and names the offending output without printing the PAN.

**Out of scope:** Cleaning PANs from historical logs; log redaction in systems outside the card flow.
**NFRs:** Redaction overhead counts towards the C2 latency budget.
**Complexity:** 2 | **Scope stability:** Stable

---

## Story 2.2: Tokenise the PAN at card capture

`stories/2-2-tokenise-at-capture.md`

**As a** Payments Engineer,
**I want** the capture endpoint to exchange each PAN for a TrustVault token before anything is stored,
**So that** systems behind the endpoint no longer receive PANs for new cards (M1).

**Metric:** M1 (MVP items 1 and 2)

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.
- C2: < 200ms additional latency at p99.
- C3: No PAN in application logs, error messages or debug output at any point.

**Dependencies:** 1.2, 1.3, 2.1

**Acceptance criteria**
1. **Given** a valid synthetic PAN, **when** it is submitted to the capture endpoint, **then** the stored card record contains the TrustVault token and no raw PAN.
2. **Given** a completed capture, **when** all application databases, queues, caches and temporary files in the test environment are scanned, **then** the submitted PAN is not found.
3. **Given** TrustVault is unavailable or times out, **when** a card is submitted, **then** the endpoint returns a retryable error and no card record or PAN is stored.
4. **Given** a client retries the same capture request, **when** the retry succeeds, **then** exactly one card record exists for that request.
5. **Given** the agreed load profile in pre-production, **when** captures run, **then** tokenisation adds less than 200ms at p99.

**Data model:** This story changes the stored card record. No diagram is emitted because the real table and column names must come from the migration files. Produce it before `/review`.

**Out of scope:** Cards already stored as raw PANs; mobile SDK; fallback storage of PANs during a vault outage.
**NFRs:** TLS 1.2 or higher; vault credentials in the approved secrets store and rotatable without a code change.
**Complexity:** 3 | **Scope stability:** Unstable until 1.2 completes

---

## Story 2.3: Detokenise only at payment submission

`stories/2-3-detokenise-at-submission.md`

**As a** Payments Engineer,
**I want** the PAN retrieved only when a payment is submitted and then discarded,
**So that** only the submission component handles PANs after capture (M1).

**Metric:** M1 (MVP items 2 and 3)

> **Interpretation:** "No PAN held in application memory" cannot be literal, because the PAN must be in memory briefly to be submitted. I read it as "not retained after the submission request ends". The Compliance Manager should confirm this with the QSA.

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.
- C2: < 200ms additional latency at p99.
- C3: No PAN in application logs, error messages or debug output at any point.

**Dependencies:** 1.2, 1.3, 2.1, 2.2

**Acceptance criteria**
1. **Given** a card stored as a token, **when** a payment is submitted, **then** the processor test endpoint receives the correct PAN and the payment result is returned.
2. **Given** a service identity other than payment submission, **when** it requests detokenisation, **then** the request is refused and no PAN is returned.
3. **Given** two consecutive payments on the same card, **when** both are submitted, **then** TrustVault receives two detokenise calls, showing the PAN was not cached.
4. **Given** a submission has finished and garbage collection has run, **when** a heap snapshot is searched, **then** the synthetic PAN is not found.
5. **Given** TrustVault is unavailable or the token is unknown, **when** a payment is submitted, **then** nothing is sent to the processor and the caller receives a distinct error for each case.
6. **Given** the agreed load profile in pre-production, **when** payments run, **then** combined tokenise and detokenise overhead per payment is less than 200ms at p99.

**Out of scope:** Refunds and chargebacks; payments on cards captured before go-live, which stay on the existing path; displaying PANs to users.
**NFRs:** Detokenise p99 target < 50ms (discovery assumption); least-privilege vault credentials.
**Complexity:** 3 | **Scope stability:** Unstable until 1.2 completes

---

## Story 2.4: Audit every tokenise and detokenise operation

`stories/2-4-audit-vault-operations.md`

**As a** Payments Compliance Manager,
**I want** a tamper-resistant record of who performed each vault operation, when, and its outcome,
**So that** the QSA can verify PAN access from one source, supporting reduced scope (M1) and lower audit cost (M2).

**Metrics:** M1, M2 (MVP item 4)

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.
- C2: < 200ms additional latency at p99.
- C3: No PAN in application logs, error messages or debug output at any point.

**Dependencies:** 2.1, 2.2, 2.3

**Acceptance criteria**
1. **Given** a successful tokenise or detokenise call, **when** the audit trail is queried, **then** one record shows the actor identity, UTC timestamp, operation and outcome.
2. **Given** a failed or refused call, **when** the audit trail is queried, **then** one record shows the same fields plus a reason code.
3. **Given** audit records from the full card-flow test run, **when** they are scanned, **then** no record contains a full PAN.
4. **Given** an application or engineer identity, **when** it attempts to change or delete an audit record, **then** the attempt is refused.
5. **Given** the audit store is unavailable, **when** a detokenise is requested, **then** no PAN is released and an alert is raised.
6. **Given** a date range and actor, **when** the Compliance Manager runs an export, **then** it contains every matching record.

AC5 favours control over availability: an audit outage stops payments on tokenised cards. The CTO should confirm this.

**Data model reuse check (ADR-026):** I could not check whether an existing audit table covers this. The diagram proceeds as a new entity; if a suitable table exists, extend it instead.

---CANVAS-JSON: {"type":"data-model","title":"Data model: vault operation audit (proposed)","content":{"mermaid":"erDiagram\n    TOKENISATION_AUDIT_EVENT {\n        uuid id PK\n        timestamptz occurred_at\n        text actor_id\n        text operation\n        text outcome\n        text reason_code\n        text correlation_id\n    }"}}---

**Out of scope:** Auditing non-vault operations; dashboards; TrustVault's own internal logs.
**NFRs:** 12 months' retention, with the latest 3 months immediately available (PCI DSS 10.5.1).
**Complexity:** 2 | **Scope stability:** Stable

---

## Story 2.5: Activate in production only after QSA sign-off

`stories/2-5-activate-after-qsa-sign-off.md`

**As a** Payments Compliance Manager,
**I want** production tokenisation blocked until QSA sign-off is recorded,
**So that** go-live is compliant and the next audit can count the reduced scope (M1) at reduced cost (M2).

**Metrics:** M1, M2

> ⚠️ **SCOPE NOTE:** Not an MVP item, but required by discovery constraint 1. Choice: 1, add to MVP.

**Architecture constraints**
- C1: PCI DSS QSA sign-off required before production go-live — this story's implementation scope falls within this regulated gate.

**Dependencies:** 1.1, 1.3, 2.1, 2.2, 2.3, 2.4; `[External: QSA assessment availability — NOT yet confirmed by operator]`

**Acceptance criteria**
1. **Given** no recorded QSA sign-off, **when** someone attempts to activate tokenisation in production, **then** activation is refused with the reason shown.
2. **Given** the evidence pack, **when** it is checked against the QSA's evidence request list, **then** every requested item is present or has a QSA-agreed exception.
3. **Given** recorded QSA sign-off, **when** an authorised person activates tokenisation, **then** new captures store tokens only, and the approver, time and sign-off reference are recorded.
4. **Given** activation is reversed after go-live, **when** a payment is made on a card already stored as a token, **then** the payment still completes through detokenisation.

**Out of scope:** Post-go-live audit measurement; removing the raw-PAN path for historical cards.
**NFRs:** Only named approvers can activate or reverse; both actions are logged.
**Complexity:** 2 | **Scope stability:** Unstable (depends on QSA findings)

---

# Checks

## Step 4a: Regulated constraints

C1 is a process gate. I also treated C3 as regulated, because it reflects PCI DSS protection of stored PANs.

| Story | C1 | C3 | Rationale |
|---|---|---|---|
| 1.1 | No | No | Documentation and QSA engagement only |
| 1.2 | No | No | Validation only, synthetic PANs |
| 1.3 | **Yes** | No | Changes a network path in PCI scope; carries no application logging |
| 2.1 | **Yes** | **Yes** | Changes logging in the card flow |
| 2.2 | **Yes** | **Yes** | Handles and stores card data |
| 2.3 | **Yes** | **Yes** | Handles PANs |
| 2.4 | **Yes** | **Yes** | Adds an audit data store |
| 2.5 | **Yes** | No | Controls production activation; handles no PANs |

✅ Every triggering story carries its constraint. Constraints checked: 2. Gaps: 0. Stories with exclusions to log: 4 (1.1, 1.2, 1.3, 2.5).

**Query for the QSA:** Constraint 1 asks for both SAQ D and an external QSA assessment. SAQ D is a self-assessment questionnaire, while a full QSA assessment normally produces a Report on Compliance. Confirm which applies.

## Step 5: Benefit coverage

| Metric | Stories that move it | Status |
|---|---|---|
| M1: ≤ 3 systems | 1.1, 1.2, 1.3, 2.1, 2.2, 2.3, 2.4, 2.5 | Covered, **at risk** from historical PANs |
| M2: ≤ £60k per audit | 1.1, 2.4, 2.5 | Covered, **at risk** because cost follows scope |

There are no orphaned metrics or unlinked stories. Two gaps in the metrics themselves:
- The 6 weeks of engineering audit effort is in the problem statement but has no metric.
- Discovery sets a 6-month deadline for scope reduction, but M1 is measured at the next annual audit, which could fall later.

## Step 6: Scope accumulator

| MVP item | Stories |
|---|---|
| 1. Tokenise at API boundary | 2.1, 2.2 |
| 2. TrustVault integration | 1.2, 1.3, 2.2, 2.3 |
| 3. Detokenise at point of use | 2.3 |
| 4. Audit logging | 2.4 |

> ⚠️ **SCOPE DRIFT DETECTED:** 8 stories against 4 MVP items, a ratio of **2.0**. Three are additions: 1.1, 1.3 and 2.5.

I classed this as intentional, since all three trace to the approved discovery. **The approvers have not agreed to it.** Proposed addition to the discovery MVP scope:

> 5. Confirm post-tokenisation audit scope with the QSA before build
> 6. Isolate the TrustVault network path in a dedicated subnet
> 7. Block production activation until QSA sign-off is recorded

## Step 7: NFR profile

`artefacts/payment-card-tokenisation/nfr-profile.md`
**Status:** Draft, human sign-off required before `/definition-of-ready`

| Area | Requirement |
|---|---|
| Performance | < 200ms combined added latency per payment at p99; detokenise target < 50ms at p99 |
| Security | No PAN in storage, logs, errors or debug output; TLS 1.2+; least-privilege vault access; fail closed |
| Data classification | Restricted (cardholder data) |
| Data residency | **Not defined.** Confirm where TrustVault stores PANs |
| Availability SLA | **Not defined.** TrustVault becomes a dependency for card payments |
| Audit retention | 12 months, latest 3 months immediately available |
| Compliance | PCI DSS, including Req. 3 (stored data), 4 (transmission), 10 (logging) and 12.8 (service providers) |

I read constraint 2 as a combined limit per payment, which is the stricter reading.

## Entries for `decisions.md`

| ID | Type | Entry |
|---|---|---|
| SCOPE-1 | SCOPE | Add Story 1.1 to MVP; approval pending |
| SCOPE-2 | SCOPE | Add Story 1.3 to MVP; approval pending |
| SCOPE-3 | SCOPE | Add Story 2.5 to MVP; approval pending |
| SCOPE-4 | SCOPE | Production vault latency test deferred because access is not established. Reinstate when the TrustVault production endpoint is available in delivery context, and before activation |
| DESIGN-1 | DESIGN | Risk-first slicing; Epic 2 waits for 1.1 and 1.2 |
| DESIGN-2 | DESIGN | Vault or audit failure blocks the operation; CTO confirmation pending |
| REG-1 | CONSTRAINT | Step 4a trigger table and exclusions; operator confirmation pending |

## Pipeline state to apply

Merge this into the feature entry in `.github/pipeline-state.json`. Set `updatedAt` when writing, and seed `guardrails` from the registry if one exists. Health is `green`, as the skill specifies, although M1 and M2 are at risk. The `metrics` IDs assume the existing entries use `M1` and `M2`.

```json
{
  "slug": "payment-card-tokenisation",
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "guardrails": [],
  "metrics": [
    { "id": "M1", "contributingStories": ["1-1-agree-audit-scope", "1-2-verify-trustvault", "1-3-isolate-network-path", "2-1-prevent-pan-leakage", "2-2-tokenise-at-capture", "2-3-detokenise-at-submission", "2-4-audit-vault-operations", "2-5-activate-after-qsa-sign-off"] },
    { "id": "M2", "contributingStories": ["1-1-agree-audit-scope", "2-4-audit-vault-operations", "2-5-activate-after-qsa-sign-off"] }
  ],
  "epics": [
    {
      "slug": "epic-1-prove-scope-and-vault",
      "name": "Prove the scope case and the vault",
      "status": "not-started",
      "stories": [
        { "slug": "1-1-agree-audit-scope", "name": "Agree the post-tokenisation audit scope with the QSA", "stage": "definition", "health": "green" },
        { "slug": "1-2-verify-trustvault", "name": "Verify TrustVault behaviour against our assumptions", "stage": "definition", "health": "green" },
        { "slug": "1-3-isolate-network-path", "name": "Isolate the network path to TrustVault", "stage": "definition", "health": "green" }
      ]
    },
    {
      "slug": "epic-2-tokenised-card-flow",
      "name": "Tokenised card flow and activation",
      "status": "not-started",
      "stories": [
        { "slug": "2-1-prevent-pan-leakage", "name": "Keep PANs out of logs, errors and debug output", "stage": "definition", "health": "green" },
        { "slug": "2-2-tokenise-at-capture", "name": "Tokenise the PAN at card capture", "stage": "definition", "health": "green" },
        { "slug": "2-3-detokenise-at-submission", "name": "Detokenise only at payment submission", "stage": "definition", "health": "green" },
        { "slug": "2-4-audit-vault-operations", "name": "Audit every tokenise and detokenise operation", "stage": "definition", "health": "green" },
        { "slug": "2-5-activate-after-qsa-sign-off", "name": "Activate in production only after QSA sign-off", "stage": "definition", "health": "green" }
      ]
    }
  ]
}
```

---

# Completion

**Definition drafted; not yet saved.** Complexity mix: six stories at 2, two at 3. The pipeline state, timing record and capture log are also unwritten.

**Needed from people:**
1. **Jane Smith and Tom Jones:** approve the three scope additions, and decide how to handle M1 if the QSA expects more than 3 systems.
2. **Tom Jones:** confirm that payments on tokenised cards stop when audit logging is down.
3. **Payments Compliance Manager:** confirm the assessment type, the "in memory" interpretation and the regulated trigger table with the QSA.
4. **Payments Engineer:** confirm TrustVault sandbox access and network team capacity.
5. **Discovery owner:** explain the "existing vault reference" used for refunds. TrustVault appears to be a new integration, so it is unclear which vault this means.

**Next:** save the artefacts, then run `/review`, starting with Story 1.1.