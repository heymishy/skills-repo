# Definition: Payment Card Tokenisation

## Read this first: the targets are unlikely to be met with this MVP

Six stories are drafted below, but **completing them will probably not achieve M1 (≤ 3 systems) or M2 (≤ £60k).**

- **Historical PANs stay put.** Bulk migration is out of scope, so raw PANs remain in the core banking database. That database, and potentially the systems connected to it, stay in PCI DSS scope.
- **Refunds may be affected.** The exclusion assumes an existing vault reference. Historical records that were never tokenised may not have one.
- **Mobile capture is unresolved.** If mobile card data passes through this platform on another path, those systems stay in scope.

**Recommendation:** before `/definition-of-ready`, have Jane Smith, Tom Jones and a QSA confirm a system-by-system scope forecast. Then either bring historical migration and purge into this feature, or re-baseline M1 and M2. I have not added migration, because it was explicitly excluded pending a data governance review.

**Other points to resolve**

| Issue | Treatment in this draft |
|---|---|
| "SAQ D" is a self-assessment questionnaire, while an external QSA assessment normally produces a Report on Compliance | Confirm the required validation type with the QSA |
| "No PAN held in application memory" cannot be literal if the application receives or submits a PAN | Read as: held only for the duration of the request, never persisted or cached |
| The network assumption depends on "Q3" capacity. The approval is dated April 2026 and it is now December 2026 | Confirm whether the subnet was delivered or needs rebooking |
| M1 is "within 6 months" in discovery but "next annual audit" in the metric | Align the measurement date |

## Run choices

| Step | Choice |
|---|---|
| Scope | All four MVP items |
| Slicing strategy | **4, risk-first**, because all three assumptions are unverified |
| Epics | One, as there are fewer than 8 stories |
| Story format | Standard. No migration stories |
| Guardrails | `architecture-guardrails.md` could not be read, so **no guardrail check was done** |
| Domain tags | Omitted, as `standards/index.yml` could not be read |
| Templates and reference folder | Not readable, so the layout follows the skill's rules |

---

## Epic: `pan-tokenisation`
`artefacts/payment-card-tokenisation/epics/pan-tokenisation.md`

**Goal:** New card payments are captured, stored and submitted using vault tokens, with the evidence needed for QSA assessment.

**Slicing strategy:** Risk-first.

**Guardrails:** Not available.

**Stories in order:** S1 to S6.

**Program design** (logical module names, not real file paths):

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    CAPTURE[Card capture endpoint] --> CLIENT[TrustVault client]\n    SUBMIT[Payment submission] --> CLIENT\n    CLIENT --> SUBNET[Isolated network path] --> VAULT[TrustVault API]\n    CAPTURE --> AUDIT[Tokenisation audit log]\n    SUBMIT --> AUDIT"}}---

### Regulated constraints (referenced by the stories)

- **C1, QSA gate:** No production activation until the required PCI DSS validation and external QSA assessment have passed.
- **C2, latency:** Tokenise and detokenise add less than 200ms at p99 within payment processing.
- **C3, no PAN leakage:** No PAN in application logs, error messages or debug output.

---

### S1: `trustvault-client`
**Complexity:** 3

**As a** Payments Engineer, **I want** a single TrustVault client with verified behaviour, **so that** PAN handling is confined to one path, supporting M1 (≤ 3 in-scope systems).

**Acceptance criteria**
1. **Given** the TrustVault API documentation, **when** S1 is completed, **then** a written finding states whether repeat tokenisation of a PAN returns the same token, and cites the source.
2. **Given** a TrustVault stub, **when** the client tokenises a test PAN, **then** it returns the stub's token.
3. **Given** a stub holding a token, **when** the client detokenises it, **then** it returns the matching test PAN.
4. **Given** a stub that times out or returns an error containing a test PAN, **when** the client is called, **then** it returns a typed failure, and captured logs and error output contain no PAN.

**Out of scope:** Capture and submission endpoints, live-vault load testing, mobile SDK.

**Architecture Constraints:** C1: this component is inside the assessed scope. C2: client timeouts fit the latency budget. C3: request and response bodies are never logged.

**Dependencies:** [External: TrustVault API documentation and credentials, availability unconfirmed]

**NFR:** Encrypted transport, with credentials held in a secrets store.

---

### S2: `vault-network-isolation` (scope addition)
**Complexity:** 3

**As a** Payments Compliance Manager, **I want** the path to TrustVault isolated in a dedicated subnet, **so that** the assessed boundary can be limited, supporting M1.

**Acceptance criteria**
1. **Given** the proposed design, **when** it is reviewed, **then** a network diagram lists every system permitted to reach TrustVault.
2. **Given** the configured network rules, **when** they are inspected, **then** only the listed application workloads are allowed outbound access to TrustVault through the subnet.
3. **Given** the design and rule export, **when** the Payments Compliance Manager files the evidence, **then** it records whether the QSA accepts the segmentation boundary.

**Out of scope:** Segmentation of unrelated systems, mobile network paths.

**Architecture Constraints:** C1: changes the regulated network boundary. C2: the path's added latency is counted in the budget. C3: no network component on this path records payload contents.

**Dependencies:** [External: network team capacity]

**NFR:** Least-privilege network access.

*Live connectivity testing is deferred until the subnet exists.*

---

### S3: `tokenise-at-capture`
**Complexity:** 3

**As a** Payments Engineer, **I want** PANs tokenised at the card capture endpoint, **so that** new card records hold no raw PAN, supporting M1.

**Acceptance criteria**
1. **Given** a valid test PAN and a TrustVault stub, **when** it is submitted to the capture endpoint, **then** the persisted record contains the token and no PAN.
2. **Given** the vault is unavailable, **when** capture is attempted, **then** the request fails with a PAN-free error and no card record is written.
3. **Given** successful and failed captures with a marked test PAN, **when** database writes, logs, error responses and debug output are searched, **then** the PAN appears in none of them.

**Out of scope:** Historical records, mobile SDK, merchant portal.

**Architecture Constraints:** C1: the endpoint receives raw PAN and is in assessed scope. C2: the tokenise call counts against the latency budget. C3: applies to all success and failure paths.

**Dependencies:** S1, S2 (S2 for deployment only)

**NFR:** No plaintext PAN fallback or queueing on failure.

---

### S4: `detokenise-at-submission`
**Complexity:** 3

**As a** Payments Engineer, **I want** tokens detokenised only during payment submission, **so that** other components never need PAN access, supporting M1.

**Acceptance criteria**
1. **Given** a stored token and a stub, **when** a payment is submitted, **then** the outbound submission contains the matching test PAN.
2. **Given** a completed or failed submission, **when** persisted stores and caches are searched, **then** they contain no PAN.
3. **Given** a caller other than payment submission, **when** it requests detokenisation, **then** the request is refused.
4. **Given** a detokenise failure, **when** a payment is submitted, **then** nothing is sent to the processor and the error contains no PAN.

**Out of scope:** Refunds, chargebacks, any display or export of PANs.

**Architecture Constraints:** C1: handles raw PAN inside assessed scope. C2: the detokenise call counts against the latency budget. C3: applies to all output, including processor error responses.

**Dependencies:** S1, S3

**NFR:** PAN lifetime is limited to the submission request.

---

### S5: `tokenisation-audit-log`
**Complexity:** 2

**As a** Payments Compliance Manager, **I want** every tokenise and detokenise operation recorded, **so that** the assessment has access evidence, supporting M1 and, indirectly, M2.

**Acceptance criteria**
1. **Given** a tokenise or detokenise attempt, **when** it succeeds or fails, **then** a record holds actor, operation, timestamp and outcome.
2. **Given** an audit record, **when** all its fields are inspected, **then** none contains a PAN.
3. **Given** the application's database role, **when** it tries to update or delete an audit record, **then** the database refuses.
4. **Given** the audit store is unavailable, **when** detokenisation is requested, **then** it is refused.

AC3 and AC4 are proposed controls. Compliance and Engineering need to confirm them, especially the availability trade-off in AC4.

**Out of scope:** Reporting dashboards, SIEM integration, retention automation.

**Architecture Constraints:** C1: audit evidence is assessed. C2: synchronous audit writes count against the latency budget. C3: no PAN in any field or logging error.

**Dependencies:** S3, S4

**NFR:** Retention period to be confirmed with Compliance.

**Data model (proposed).** This shows the new entity only. Existing tables are omitted because the migration files could not be read, so their real names are unknown. Add them before finalising. I have provisionally treated the audit entity as new; check whether an existing audit table can be extended (ADR-026).

---CANVAS-JSON: {"type":"data-model","title":"Data model (proposed, new entity only)","content":{"mermaid":"erDiagram\n    TOKENISATION_AUDIT {\n        uuid id PK\n        text actor\n        text operation\n        timestamptz occurred_at\n        text outcome\n    }"}}---

---

### S6: `qsa-go-live-gate` (scope addition)
**Complexity:** 3

**As a** Finance Director, **I want** QSA evidence of the achieved scope before go-live, **so that** the budget decision rests on a verified position for M1 and M2.

**Acceptance criteria**
1. **Given** S1 to S5 are complete, **when** the evidence pack is assembled, **then** it lists every system still storing, processing or transmitting PANs, including historical stores.
2. **Given** an approved pre-production environment connected to TrustVault, **when** the agreed peak load is run, **then** added p99 latency for tokenise and detokenise paths is below 200ms.
3. **Given** the same environment, **when** one test PAN is tokenised repeatedly, **then** the observed token behaviour matches the S1 finding.
4. **Given** the QSA assessment result, **when** the go-live decision is recorded, **then** activation is approved only if the assessment passed.

**Out of scope:** Fixing unrelated audit findings, historical migration.

**Architecture Constraints:** C1: this is the go-live gate. C2 and C3 are excluded as implementation constraints (validation-only story), although AC2 verifies C2.

**Dependencies:** S1 to S5; [External: QSA engagement and pre-production vault access]

**NFR:** Evidence contains no PANs.

*AC2 and AC3 are deferred until pre-production vault access is confirmed. They remain mandatory before go-live.*

---

## Checks

### Regulated constraint propagation

| Constraint | Triggering stories | Result |
|---|---|---|
| C1 | S1 to S6 | Present in all |
| C2 | S1 to S5 | Present in all |
| C3 | S1 to S5 | Present in all |

### Metric coverage

| Metric | Stories that contribute | Target achievable with these alone? |
|---|---|---|
| M1 | S1 to S6 | **At risk** |
| M2 | S5, S6 directly; S1 to S4 through M1 | **At risk**; fees also depend on QSA pricing |

No story lacks a metric link. Neither persona benefit of reduced preparation effort (6 weeks of engineering, 3 weeks of compliance coordination) has a metric; consider adding one.

### Scope accumulator

| Measure | Result |
|---|---|
| MVP items covered | 4 of 4: item 1 (S3), item 2 (S1), item 3 (S4), item 4 (S5) |
| Stories | 6, a ratio of 1.5 |
| Additions | 2: S2 (segmentation) and S6 (assessment gate) |
| Deferred | Historical migration |

I recommend adding S2 and S6, as the scope reduction and the go-live constraint depend on them. **The approvers have not agreed this**, and the discovery artefact is unchanged.

## NFR profile
`artefacts/payment-card-tokenisation/nfr-profile.md`

- **Status:** Draft, awaiting human sign-off
- **Performance:** added latency below 200ms at p99. The 50ms detokenise figure is an unverified assumption, not a target.
- **Security:** no PAN leakage or storage of new PANs, restricted detokenisation, encrypted transport, audit logging, network isolation
- **Data classification:** Restricted
- **Data residency:** Not stated; confirm where TrustVault holds data
- **Availability SLA:** Not defined, although TrustVault becomes a payment-path dependency
- **Compliance:** PCI DSS; validation type to be confirmed

## Decisions to log (`decisions.md`)

- **SLICE:** risk-first.
- **SCOPE:** S2 and S6 proposed, pending approver confirmation.
- **SCOPE:** live network checks deferred. Revisit when the subnet exists.
- **SCOPE:** live latency and idempotency checks deferred. Revisit when pre-production vault access is available.
- **RISK (open):** historical PANs may prevent M1 and M2.
- **CONSTRAINT:** triggers as tabled above; C2 and C3 excluded from S6.

**Capture log:** tokenising new PANs does not by itself remove scope while historical PANs remain.

## State and next step

**No files were written, and pipeline state and timing records were not updated**, because I have no file tools here. When saving, apply:

- Feature: `stage: "definition"`, `slicingStrategy: "risk-first"`, `guardrails: []`. I suggest `health: "amber"` rather than the skill's default green, given the metric risk.
- Epic `pan-tokenisation`, status `not-started`, with the six story slugs nested under it.
- `contributingStories` for M1 and M2: all six slugs.

I skipped the learnings and `/estimate` prompts. **Next:** resolve the scope forecast, then run `/review` on the stories.