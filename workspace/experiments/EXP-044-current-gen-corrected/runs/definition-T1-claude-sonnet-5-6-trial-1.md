# Definition: Payment Card Tokenisation

## Read first

The stories are drafted, but **M1 and M2 are at serious risk with the MVP as approved**.

| # | Issue | Why it matters | Who decides |
|---|---|---|---|
| 1 | **Historical PANs stay in the core banking database**, because bulk migration is out of scope. | The database stores raw PANs, so it and its connected systems are likely to stay in PCI DSS scope. Reaching ≤ 3 systems and ≤ £60k may be impossible. | Jane Smith, Tom Jones, Finance Director |
| 2 | **"No PAN held in application memory"** conflicts with detokenising for payment submission. | If the application receives the PAN, it holds it in memory, however briefly, and stays in scope. The alternative is for TrustVault to forward the submission itself, if it can. | Tom Jones |
| 3 | **Payments on legacy records** have no token. | The out-of-scope note relies on an "existing vault reference", which historical records may not have. | Payments Engineering |
| 4 | **Constraint 1 names SAQ D and an external QSA assessment.** | SAQ D is a self-assessment questionnaire. A QSA assessment normally produces a Report on Compliance. Confirm which is required. | Jane Smith |
| 5 | **The discovery is nine months old.** | The subnet assumption depended on Q3 network capacity. If that meant Q3 2026, it has passed, so confirm the outcome. | Network team |

**Recommendation:** resolve issue 1 before build starts. Either bring historical PAN migration into scope or re-baseline M1 and M2. I have not added migration, since it was explicitly excluded pending a data governance review. Story S1.2 tests this risk early.

## Choices and checks

- **Entry condition:** passed. The discovery is Approved and both metrics have targets.
- **Reference materials and guardrails:** none were available to me, so no guardrail check was run. `guardrails: []`.
- **Slicing strategy:** **4, risk-first**, because the vault behaviour, latency, network path and scope reduction are all unproven.
- **Epics:** two, separating proof of feasibility from the build and go-live.
- **Platform availability:** access to TrustVault sandbox, production vault and the dedicated subnet is unconfirmed. Build ACs therefore run against a test stub of TrustVault's documented contract. Real-environment checks are deferred (see Decisions).
- **Domain tags:** omitted, as `.github/standards/index.yml` was not available.

---

## Epic 1: `artefacts/payment-card-tokenisation/epics/e1-prove-feasibility.md`

**Title:** Prove the vault and the scope reduction
**Slicing strategy:** Risk-first
**Goal:** Establish whether TrustVault and the proposed design can deliver the scope reduction before build effort is committed.
**Stories:** S1.1, S1.2
**Guardrails:** not available

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design (provisional, module roles only)","content":{"mermaid":"flowchart LR\n    CAPTURE[Card capture endpoint] --> CLIENT[TrustVault client]\n    SUBMIT[Payment submission] --> CLIENT\n    CLIENT --> VAULT[TrustVault API]\n    CLIENT --> AUDIT[Tokenisation audit logger]\n    CAPTURE --> SAFE[PAN-safe logging and errors]\n    SUBMIT --> SAFE\n    CLIENT --> SAFE\n    SUBMIT --> NETWORK[Payment network adapter]"}}---

### S1.1 `s1-1-trustvault-feasibility`: Verify the TrustVault contract

**As a** Payments Engineer
**I want** TrustVault's actual behaviour confirmed
**So that** the design can deliver the reduction in in-scope systems (M1)

**Acceptance criteria**
1. **Given** the TrustVault API documentation, **when** the review is complete, **then** a findings record states whether tokenisation is idempotent for the same PAN, citing the documentation section or written vendor confirmation.
2. **Given** the same documentation, **when** the review is complete, **then** the record states whether TrustVault can forward payment submissions without returning the PAN to the bank.
3. **Given** the vendor's published or supplied latency and availability figures, **when** they are compared with the 200ms p99 budget, **then** the record states the comparison and names any figure the vendor did not supply.
4. **Given** the engineering team needs a test environment, **when** the review is complete, **then** the record states whether a sandbox is available and documents the request and response contract the test stub will implement.

**Architecture Constraints:** No real PANs are used in any investigation.
**Dependencies:** Upstream: none. [External: TrustVault documentation and vendor contact, unconfirmed]
**Out of scope:** Production integration code; load testing the production vault.
**NFRs:** Security: test card numbers only.
**Complexity:** 2

### S1.2 `s1-2-cde-scope-validation`: Validate the target scope with the QSA

**As a** Payments Compliance Manager
**I want** the QSA's view of which systems stay in scope under the proposed design
**So that** we know whether ≤ 3 systems (M1) and ≤ £60k (M2) are achievable

**Acceptance criteria**
1. **Given** the 14 baseline systems, **when** the scope analysis is complete, **then** each is recorded as in scope, out of scope or undetermined, with a reason.
2. **Given** historical PANs remain in the core banking database, **when** the analysis is submitted to the QSA, **then** it shows that retention and its effect on connected systems.
3. **Given** the analysis has been submitted, **when** the QSA responds, **then** the response is recorded with the projected in-scope system count and audit fee.
4. **Given** the projected count exceeds 3 or the fee exceeds £60k, **when** the response is recorded, **then** a decision to change scope, re-baseline or stop is logged with a named approver.

**Architecture Constraints:**
- C1: PCI DSS QSA sign-off is required before production go-live. This story is an early scoping view and does not count as that sign-off.

**Dependencies:** Upstream: `s1-1-trustvault-feasibility`. [External: QSA availability, unconfirmed]
**Out of scope:** Formal QSA assessment (S2.5); migrating historical PANs.
**NFRs:** Evidence contains no PANs.
**Complexity:** 2
**Scope note:** Not an MVP item. Added because nothing else tests whether the metrics are reachable.

---

## Epic 2: `artefacts/payment-card-tokenisation/epics/e2-tokenised-payment-path.md`

**Title:** Tokenised payment path and go-live
**Slicing strategy:** Risk-first
**Goal:** Capture and submit payments using tokens, with evidence sufficient for QSA sign-off.
**Stories:** S2.1 to S2.5
**Guardrails:** not available

**Constraints applied to S2.1 to S2.4:**
- **C1:** this story's implementation falls within the PCI DSS QSA sign-off gate. No production activation before sign-off.
- **C3:** no PAN in application logs, error messages or debug output.

### S2.1 `s2-1-tokenise-at-capture`: Tokenise PANs at the capture endpoint

**As a** Payments Engineer
**I want** PANs exchanged for tokens at the capture API boundary
**So that** downstream systems no longer receive them, reducing audit scope (M1)

**Acceptance criteria**
1. **Given** a valid test PAN, **when** it is submitted to the capture endpoint, **then** the stored record and the response contain the token and no PAN.
2. **Given** a capture request, **when** it completes, **then** a search of application data stores for the test PAN returns no match.
3. **Given** the vault stub returns an error or exceeds the configured timeout, **when** a capture is attempted, **then** the request fails with a PAN-free error and nothing containing the PAN is stored or queued.
4. **Given** an invalid PAN, **when** it is submitted, **then** it is rejected without the submitted value being echoed.

**Architecture Constraints:** C1 and C3 as above. C2: added latency ≤ 200ms at p99.
**Dependencies:** Upstream: `s1-1-trustvault-feasibility`, `s1-2-cde-scope-validation`
**Out of scope:** Mobile SDK; historical PAN migration; merchant portal.
**NFRs:** Encrypted transport to the vault; C2 latency.
**Complexity:** 3

### S2.2 `s2-2-detokenise-at-submission`: Detokenise only for payment submission

**As a** Payments Engineer
**I want** PANs retrieved only at the moment of payment submission
**So that** as few components as possible remain in audit scope (M1)

**Acceptance criteria**
1. **Given** a tokenised record, **when** a payment is submitted, **then** the network adapter stub receives the correct test PAN and no data store or cache contains it afterwards.
2. **Given** a caller other than payment submission, **when** it requests detokenisation, **then** the request is refused and no vault call is made.
3. **Given** the vault stub fails or times out, **when** a payment is submitted, **then** no submission is sent and a PAN-free error is returned.
4. **Given** a legacy record with no token, **when** a payment is submitted, **then** it follows the existing submission path and is counted as an untokenised submission.

**Architecture Constraints:** C1 and C3 as above. C2 latency budget. The PAN exists only within the submission request and is never persisted or cached. This is my testable reading of "no PAN held in application memory" and needs approval (issue 2). If TrustVault can forward submissions, rewrite AC1 so the application never receives the PAN. AC4 keeps legacy payments working but leaves that path in scope (issue 3).
**Dependencies:** Upstream: `s2-1-tokenise-at-capture`
**Out of scope:** Refunds and chargebacks; any other detokenise use.
**NFRs:** Restricted caller access; C2 latency.
**Complexity:** 3

### S2.3 `s2-3-pan-free-output`: Keep PANs out of logs and errors

**As a** Payments Compliance Manager
**I want** demonstrable protection against PANs in diagnostic output
**So that** logging and monitoring systems can be assessed as out of scope (M1)

**Acceptance criteria**
1. **Given** test PANs run through successful capture and submission with debug logging on, **when** all application output is searched, **then** no PAN is found.
2. **Given** forced failures (vault error, timeout, malformed request, unhandled exception), **when** logs and responses are searched, **then** no PAN is found.
3. **Given** a change that writes a test PAN to a log, **when** the automated test suite runs, **then** it fails.

**Architecture Constraints:** C1 and C3 as above.
**Dependencies:** Upstream: `s2-1-tokenise-at-capture`, `s2-2-detokenise-at-submission`
**Out of scope:** Cleaning PANs from historical logs; third-party systems' own logging.
**NFRs:** Covers traces and crash reports as well as logs.
**Complexity:** 2

### S2.4 `s2-4-tokenisation-audit-log`: Audit tokenise and detokenise operations

**As a** Payments Compliance Manager
**I want** a record of who did what, when, and with what outcome
**So that** the reduced scope can be evidenced to the QSA with less audit effort and cost (M2)

**Acceptance criteria**
1. **Given** a successful tokenise or detokenise, **when** it completes, **then** an entry records caller identity, operation, timestamp and outcome.
2. **Given** a failed or refused operation, **when** it ends, **then** an entry records the same fields with the failure outcome.
3. **Given** any audit entry, **when** it is inspected, **then** it contains no PAN.
4. **Given** the application's own credentials, **when** they attempt to change or delete an entry, **then** the attempt is refused.

**Architecture Constraints:** C1 and C3 as above.
**Dependencies:** Upstream: `s2-1-tokenise-at-capture`, `s2-2-detokenise-at-submission`
**Out of scope:** Reporting dashboards; audit logging for other operations.
**NFRs:** Retention to be confirmed. PCI DSS v4.0 requirement 10.5.1 calls for at least 12 months, with 3 months immediately available.
**Complexity:** 2

### S2.5 `s2-5-qsa-signoff-gate`: Obtain QSA sign-off before activation

**As a** Finance Director
**I want** QSA-assessed evidence of the new scope before activation
**So that** budget decisions rest on a confirmed system count and fee (M1, M2)

**Acceptance criteria**
1. **Given** the production-like environment, **when** the evidence pack is assembled, **then** it includes data flows, the system scope list, PAN search results and audit log samples.
2. **Given** the dedicated subnet is provisioned, **when** segmentation is tested, **then** only approved application components can reach TrustVault and the results are in the pack.
3. **Given** a load test against an agreed vault environment, **when** it completes, **then** added latency at p99 is recorded and is ≤ 200ms for a pass.
4. **Given** no recorded QSA sign-off, **when** production activation is requested, **then** it is refused.

**Architecture Constraints:** C1: the external QSA assessment must pass before go-live. C3: evidence contains no PANs. C2: ≤ 200ms added latency at p99.
**Dependencies:** Upstream: `s2-3-pan-free-output`, `s2-4-tokenisation-audit-log`. [External: subnet, vault test environment and QSA, all unconfirmed]
**Out of scope:** The post-go-live annual audit; scope for mobile SDK.
**NFRs:** Named human sign-off required.
**Complexity:** 2
**Platform note:** AC2 and AC3 are **deferred, not currently testable**. They become active ACs when the subnet and test environment are confirmed. Go-live stays blocked until then.
**Scope note:** Not an MVP item. Required by Constraint 1.

---

## Regulated constraint propagation (Step 4a)

| Constraint | Triggering stories | Present in each? | Excluded |
|---|---|---|---|
| C1: QSA sign-off | S2.1–S2.5 (also noted in S1.2) | Yes | S1.1 (vendor research), S1.2 (scoping) |
| C3: no PAN in output | S2.1–S2.5 | Yes | S1.1, S1.2 (no implementation) |

C2 is a performance SLA, not a regulated constraint. The trigger assignment is my recommendation and has not been confirmed by an operator.

## Benefit coverage matrix

| Metric | Stories that move it | Confidence |
|---|---|---|
| M1: ≤ 3 in-scope systems | S1.1, S1.2, S2.1, S2.2, S2.3, S2.5 | **At risk** (issues 1–3) |
| M2: ≤ £60k per cycle | S1.2, S2.4, S2.5 | **At risk** (depends on M1) |

There are no metric gaps or unlinked stories. The discovery says "within 6 months of go-live", while the metric says "next annual audit cycle". Align these.

## Scope accumulator

- **MVP items covered:** 4 of 4
  - Item 1: S2.1, S2.3
  - Item 2: S1.1, S2.1
  - Item 3: S2.2
  - Item 4: S2.4
- **Stories:** 7. **Ratio:** 1.75
- **Additions:** S1.2 and S2.5. **Deferred stories:** 0. **Unlinked stories:** 0

⚠️ **Scope drift flag:** the ratio exceeds 1.5 and the additions are not yet approved. My recommendation is **option 1, intentional growth**: both additions are assurance work, not new functionality. Proposed discovery amendment, for approval: *"QSA scope validation before build, and QSA sign-off evidence before activation."* I have not changed the approved discovery.

## NFR profile: `nfr-profile.md`

| Area | Profile |
|---|---|
| Status | Draft, awaiting human sign-off |
| Performance | ≤ 200ms added latency at p99. The 50ms detokenise figure is an unverified assumption, not a target. |
| Security | No raw PAN storage; no PAN in output; restricted detokenisation; encrypted transport; network isolation; append-only audit log |
| Data classification | Restricted |
| Data residency | Not stated; confirm, including vault location |
| Availability SLA | **Not defined.** The vault becomes a dependency for capture and payment submission, so set one. |
| Compliance | PCI DSS (QSA sign-off required) |
| Audit retention | To be confirmed (see S2.4) |

## Decisions: entries for `decisions.md`

1. **SCOPE:** real-vault idempotency and latency checks deferred from build ACs. Revisit when TrustVault test access is confirmed. Latency is gated at S2.5.
2. **SCOPE:** subnet segmentation check deferred. Revisit when the network team confirms provisioning.
3. **SCOPE (proposed):** add S1.2 and S2.5.
4. **RISK (open):** historical PANs may prevent M1 and M2.
5. **DESIGN (open):** memory-handling wording, vault forwarding and the legacy payment path.
6. **Regulated triggers:** as in the Step 4a table.

**Capture log (agent-auto):** check that retained historical data is compatible with any scope reduction target before approving discovery.

## Not done

- **Files and state:** I can't write files here, so nothing has been saved, no timing record was appended and **pipeline state is not updated**.
- **Data model diagram:** S2.1, S2.2 and S2.4 touch persisted data, but I don't have the migration files. I omitted the diagram rather than invent table names. When adding it, check whether an existing audit table can serve S2.4.
- **Learnings and estimate:** both skipped.

**Pipeline state to apply:**

```json
{
  "stage": "definition",
  "health": "amber",
  "updatedAt": "2026-12-31",
  "slicingStrategy": "risk-first",
  "epics": [
    {"slug": "e1-prove-feasibility", "name": "Prove the vault and the scope reduction", "status": "not-started", "stories": [
      {"slug": "s1-1-trustvault-feasibility", "name": "Verify the TrustVault contract", "stage": "definition", "health": "green"},
      {"slug": "s1-2-cde-scope-validation", "name": "Validate the target scope with the QSA", "stage": "definition", "health": "amber"}
    ]},
    {"slug": "e2-tokenised-payment-path", "name": "Tokenised payment path and go-live", "status": "not-started", "stories": [
      {"slug": "s2-1-tokenise-at-capture", "name": "Tokenise PANs at the capture endpoint", "stage": "definition", "health": "green"},
      {"slug": "s2-2-detokenise-at-submission", "name": "Detokenise only for payment submission", "stage": "definition", "health": "amber"},
      {"slug": "s2-3-pan-free-output", "name": "Keep PANs out of logs and errors", "stage": "definition", "health": "green"},
      {"slug": "s2-4-tokenisation-audit-log", "name": "Audit tokenise and detokenise operations", "stage": "definition", "health": "green"},
      {"slug": "s2-5-qsa-signoff-gate", "name": "Obtain QSA sign-off before activation", "stage": "definition", "health": "amber"}
    ]}
  ],
  "metrics": [
    {"id": "M1", "contributingStories": ["s1-1-trustvault-feasibility", "s1-2-cde-scope-validation", "s2-1-tokenise-at-capture", "s2-2-detokenise-at-submission", "s2-3-pan-free-output", "s2-5-qsa-signoff-gate"]},
    {"id": "M2", "contributingStories": ["s1-2-cde-scope-validation", "s2-4-tokenisation-audit-log", "s2-5-qsa-signoff-gate"]}
  ],
  "guardrails": []
}
```

I set health to amber rather than the skill's default green because of the open risks.

**Next step:** take issues 1 and 2 to Jane Smith and Tom Jones, then run `/review`. S1.1 can start in the meantime.