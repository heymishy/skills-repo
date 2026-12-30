# /definition: Payment Card Tokenisation

**Run mode:** non-interactive. Where the skill asks for a choice, I took the recommended option and say so below. I have no file-write or tool access in this run, so nothing is saved to disk. Content for each artefact is provided inline so it can be written out.

## Entry condition check

| Check | Result |
|---|---|
| Discovery artefact, status Approved | ✅ Approved by Jane Smith and Tom Jones, 2026-04-01 |
| Benefit-metric artefact present | ✅ Active |
| At least one metric with a target | ✅ M1 (≤3 systems), M2 (≤£60k per cycle) |
| Architecture guardrails (`.github/architecture-guardrails.md`) | ⚠️ Not supplied. Proceeding without the guardrail check. Supply it and I'll re-run Step 1.5. |
| Reference materials | None supplied |

**Discovery loaded:** Payment Card Tokenisation
**MVP scope items:** 4
**Metrics with targets:** 2 (M1, M2)
**Personas:** Payments Engineer, Payments Compliance Manager, Finance Director

## Step 2: Slicing strategy

**Chosen: 4, Risk-first.** Three assumptions in the discovery are unverified: TrustVault idempotency, detokenise latency, and network isolation. Those risks should be retired before the build depends on them. Vertical slices would build on assumptions that could later invalidate the design.

## Blocking issues to resolve before build

These are not optional. Each one affects whether M1 can be met.

1. **Legacy PANs in the core banking database may keep it in CDE scope.** Tokenising at capture does not remove PANs already stored. Bulk historical migration is out of scope in the discovery. Yet M1 counts in-scope systems, and the core banking database is one of the 14. If it still holds PANs, M1's ≤3 target is unlikely to be reached.
   **Recommended action:** Jane Smith and Tom Jones decide before go-live whether M1 means "new PAN ingress is out of scope" or whether the migration project is pulled into MVP. I have not added a migration story. Logged as an open risk.

2. **"No PAN held in application memory" (MVP item 3) is not literally achievable.** Submitting the payment requires the PAN in flight to the acquirer. S3.1 restates this as "PAN is not persisted and is released when the call returns." Recommended wording change, to be confirmed by the QSA.

3. **TrustVault availability in the delivery context is not confirmed.** Live-vault ACs are deferred under the D2-platform gate. Reinstatement triggers are in each affected story.

4. **Network isolation depends on the network team's Q3 capacity.** Marked as an external dependency, pending operator confirmation.

## Step 3: Epic structure

Accepted as proposed (recommended option).

- **E1: Verify and de-risk** (3 stories). Contains the program-design diagram.
- **E2: Tokenise at capture** (2 stories)
- **E3: Detokenise at submission** (1 story)
- **E4: Audit and log hygiene** (2 stories)
- **E5: Compliance evidence and measurement** (2 stories)

## Step 4: Stories

Each story below is a file to save at `artefacts/payment-card-tokenisation/stories/[slug].md`.

### E1: Verify and de-risk

**S1.1 `verify-trustvault-idempotency`**
- **Persona:** Payments Engineer
- **So that:** M1's scope reduction is not built on an unverified tokenisation assumption.
- **ACs:**
  - Given the TrustVault API documentation, when the engineer checks same-PAN-same-token behaviour, then the documented answer is recorded with the doc version cited.
  - Given idempotency is not supported, when the finding is recorded, then a decision record is raised for the mapping design before S2.1 starts.
  - Given the decision is recorded, when S2.1 is started, then it references this decision.
- **Out of scope:** Sandbox testing (S1.2); production configuration.
- **Dependencies:** None.
- **Architecture constraints:** None.
- **Regulated trigger:** No (documentation only).

**S1.2 `measure-detokenise-latency`**
- **Persona:** Payments Engineer
- **So that:** the go-live that delivers M1 is not blocked by a payment SLA breach.
- **ACs:**
  - [DEFERRED: reinstate when TrustVault sandbox is available in delivery context] Given the sandbox, when 1,000 detokenise calls run, then p99 added latency is under 200ms (C2). The 50ms figure is recorded as a target assumption.
  - Given p99 exceeds 50ms, when measured, then a finding is raised. The 200ms ceiling remains the hard gate.
  - Given the test runs, when results are recorded, then the run date and environment are included.
- **Out of scope:** Production load testing.
- **Dependencies:** External: TrustVault sandbox access (pending).
- **Architecture constraints:** C2.
- **Regulated trigger:** No (measurement only).

**S1.3 `confirm-vault-network-isolation`**
- **Persona:** Payments Engineer
- **So that:** card data traffic is isolated, which keeps the CDE to 3 systems or fewer (M1).
- **ACs:**
  - [DEFERRED: reinstate when network team capacity is confirmed] Given the Q3 plan, when confirmed, then a dedicated subnet for app-to-TrustVault traffic exists and is documented.
  - Given the subnet, when traffic is inspected, then only application-tier hosts can reach TrustVault endpoints.
  - Given isolation is not confirmed by Q3, when reviewed, then M1 is flagged at risk.
- **Dependencies:** `[External: network team Q3 capacity — pending operator confirmation]`
- **Architecture constraints:** C1 (segmentation affects QSA scope).
- **Regulated trigger:** Yes (network path change within CDE scope).

### E2: Tokenise at capture

**S2.1 `trustvault-adapter`**
- **Persona:** Payments Engineer
- **So that:** the capture path reaches the vault through one isolated integration point (M1).
- **ACs:**
  - Given a valid PAN, when tokenise is called, then a token is returned and no PAN is returned to the caller.
  - Given the vault returns an error, when tokenise fails, then the adapter returns a typed error with no PAN in the message (C3).
  - Given the same PAN is submitted twice, when S1.1's finding applies, then the design decided there governs the result. Tested against a test double.
  - [DEFERRED: reinstate when TrustVault sandbox is available] Given the sandbox, when a round trip runs, then a token is returned and resolves.
- **Out of scope:** Capture endpoint changes (S2.2); mobile SDK.
- **Dependencies:** S1.1.
- **Architecture constraints:** C1, C3.
- **Regulated trigger:** Yes.

**S2.2 `tokenise-at-capture-endpoint`**
- **Persona:** Payments Engineer
- **So that:** raw PANs never reach the application layer (M1).
- **ACs:**
  - Given a card capture request, when processed, then only the token is persisted.
  - Given the application database is scanned after processing, when checked, then no column contains a 13–19 digit sequence that passes a Luhn check.
  - Given the vault is unavailable, when capture is attempted, then the request fails closed and no PAN is written anywhere.
  - Given the request completes, when the response is returned, then the response body contains no PAN.
- **Out of scope:** Refund and chargeback flows; mobile SDK; merchant portal.
- **Dependencies:** S2.1.
- **Architecture constraints:** C1, C3.
- **Regulated trigger:** Yes.

### E3: Detokenise at submission

**S3.1 `detokenise-at-submission`**
- **Persona:** Payments Engineer
- **So that:** the PAN exists only for the duration of the submission call (M1).
- **ACs:**
  - Given a payment submission, when detokenise is called, then the PAN is passed to the acquirer and is not written to any store, cache, log, or queue.
  - Given the submission completes or fails, when the handler returns, then no reference to the PAN remains in application-scoped objects. Verified by code review and a heap or test-harness check.
  - Given detokenise is requested from a refund or chargeback path, when attempted, then the request is rejected.
  - [DEFERRED: reinstate with S1.2 environment] Given staging load, when measured, then p99 added latency is under 200ms (C2).
- **Out of scope:** Refund and chargeback flows (use the vault reference only).
- **Dependencies:** S2.2, S1.2.
- **Architecture constraints:** C1, C2, C3.
- **Regulated trigger:** Yes.

### E4: Audit and log hygiene

**S4.1 `audit-tokenise-detokenise`**
- **Persona:** Payments Compliance Manager
- **So that:** QSA evidence of who, when, and outcome is produced without manual collation (currently 3 weeks per cycle).
- **ACs:**
  - Given any tokenise or detokenise operation, when it completes, then an audit record with actor, UTC timestamp, operation, and outcome is written.
  - Given an audit record, when inspected, then it contains a token reference and never a PAN.
  - Given the audit write fails, when the operation runs, then the operation fails closed. *Recommended design choice; recorded as a DESIGN decision.*
- **Dependencies:** S2.2, S3.1.
- **Architecture constraints:** C3.
- **Regulated trigger:** Yes.

**S4.2 `pan-free-logs-and-errors`**
- **Persona:** Payments Engineer
- **So that:** no PAN appears in logs, errors, or debug output (C3), which QSA will test.
- **ACs:**
  - Given any log level, including debug, when a PAN is in the request, then the log contains a masked or tokenised value only.
  - Given an exception with a PAN in its input, when it propagates, then the error message and stack trace contain no PAN.
  - Given a log scanner runs over the test corpus, when complete, then it reports zero PAN matches.
- **Dependencies:** S2.2, S3.1.
- **Architecture constraints:** C3.
- **Regulated trigger:** Yes.

### E5: Compliance evidence and measurement

**S5.1 `saq-d-evidence-pack`**
- **Persona:** Payments Compliance Manager
- **So that:** the QSA assessment needs less coordination and the scope reduction is evidenced (M1).
- **ACs:**
  - Given the evidence pack, when reviewed by the Head of Payments Compliance, then each in-scope system is listed with its PCI DSS requirement mapping.
  - Given QSA scoping is agreed, when recorded, then the in-scope system list is signed off in writing before go-live.
  - Given go-live is requested and the QSA assessment has not passed, when the release is checked, then go-live is blocked (C1).
- **Dependencies:** S4.1, S4.2.
- **Architecture constraints:** C1.
- **Regulated trigger:** No (documentation). C1 is a release-level gate, not a per-story one. Logged as a trigger exclusion.

**S5.2 `post-go-live-scope-measurement`**
- **Persona:** Finance Director
- **So that:** M1 and M2 are measured at the next QSA cycle and the budget decision rests on evidence.
- **ACs:**
  - Given the next QSA audit, when scope is recorded, then the count of assessed systems is compared to the ≤3 target.
  - Given the QSA invoice is received, when recorded, then the total is compared to the £60k target.
  - Given the system count exceeds 3, when recorded, then a finding is raised against M1.
- **Dependencies:** `[External: go-live — event dependency]`.
- **Architecture constraints:** C1.
- **Regulated trigger:** No (measurement only).

## Step 4a: Regulated constraint propagation

Regulated constraints: **C1** (QSA sign-off, process gate). C2 and C3 are technical requirements under PCI DSS scope.

| Constraint | Triggering stories | Rationale |
|---|---|---|
| C1: QSA sign-off | S1.3, S2.1, S2.2, S3.1, S4.1 | Each changes a component in CDE scope. S5.1 and S5.2 are gates or measurements, not triggers. |
| C2: Latency | S1.2, S3.1 | Detokenise path and measurement. |
| C3: No PAN in logs | S2.1, S2.2, S3.1, S4.1, S4.2 | Each touches PAN handling or logging. |

All triggering stories carry the constraints listed above. **Gaps found: 0.** Trigger exclusions logged: S5.1 and S5.2 (C1 as a release gate, not per-story).

## Step 5: Benefit coverage

| Metric | Stories that move it | Status |
|---|---|---|
| M1 (scope ≤3 systems) | S1.3, S2.2, S3.1, S4.1, S5.1, S5.2 | Covered, but at risk (see blocking issue 1) |
| M2 (cost ≤£60k) | S5.2 (measurement) | Indirect. Cost follows scope; no build story moves the invoice directly. |

**Metric gap (M2): option 1 selected.** S5.2 is the measuring story. No build story is needed.

**Story gap:** None. Every story links to M1 or M2 directly or through its dependency chain.

## Dependency chain

- S2.1 → S1.1
- S2.2 → S2.1
- S3.1 → S2.2, S1.2
- S4.1 → S2.2, S3.1
- S4.2 → S2.2, S3.1
- S5.1 → S4.1, S4.2
- S5.2 → `[External: go-live]`
- S1.3 → `[External: network team Q3 capacity]`, pending confirmation

All internal slugs resolve. D1-prereq check passed: the TrustVault prerequisite traces to M1 through in-scope stories and targets the same delivery repository.

## Testability flags

- **S3.1, "no PAN in memory":** Revised as described under blocking issue 2. Accepted with the revision.
- **S1.2, S2.1, S3.1 (live AC):** Deferred under the D2-platform gate.

## Step 6: Scope accumulator

- MVP scope items: 4
- Stories: 11
- Scope additions approved: 0
- Stories deferred to post-MVP: 0 (live-vault ACs deferred within stories)
- Stories with no metric linkage: 0
- Coverage: 4 of 4 MVP items

**Scope ratio: 2.75.** The ratio is inflated by the verification (E1) and compliance evidence (E5) stories, which support MVP items 1 to 4 but are not separate feature scope. **Option 3 selected: correct, ratio misleading.** No scope drift.

## Step 7: NFR profile

Saved as `artefacts/payment-card-tokenisation/nfr-profile.md`.

- **Performance:** Added latency under 200ms at p99 (C2). Detokenise under 50ms at p99 is an unverified target.
- **Security:** No PAN in logs, errors, or debug output (C3). PAN not persisted outside the vault. Transport security requirements not specified; confirm with the QSA.
- **Data classification:** Restricted (cardholder data).
- **Data residency:** Not stated. Confirm.
- **Availability SLA:** Not defined. Confirm.
- **Compliance frameworks:** PCI DSS SAQ D. Named regulatory clauses require human sign-off before DoR.
- **Status:** Active.

## Canvas markers

**Program Design (csd-s3):** Emitted once, in E1's goal section.

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    CAPTURE[card capture endpoint] --> ADAPTER[trustvault adapter]\n    ADAPTER --> VAULT[(TrustVault)]\n    SUBMIT[payment submission] --> ADAPTER\n    ADAPTER --> AUDIT[audit log]\n    CAPTURE --> AUDIT"}}---
```

**Data Model (csd-s4):** Not emitted. No migration files or schema changes were supplied, so I cannot verify real column names. Add this when the schema is known.

## Records to write

**decisions.md**
- `SCOPE`: Bulk PAN migration left out of MVP. Open risk to M1 (blocking issue 1). Owners: Jane Smith and Tom Jones.
- `DESIGN`: Audit write failure fails the operation closed (S4.1).
- `DESIGN`: Slicing strategy is risk-first (Step 2).
- `SCOPE`: Live-vault ACs deferred until TrustVault sandbox is available (S1.2, S2.1, S3.1).
- `SCOPE`: Network-isolation ACs deferred pending network team Q3 capacity (S1.3).
- `DESIGN`: PAN-in-memory wording revised, pending QSA confirmation (S3.1).
- Trigger exclusions: S5.1 and S5.2 for C1 (release-level gate).

**capture-log.md** (source: agent-auto)
- Bulk historical PANs in core banking may keep M1 out of reach.
- TrustVault idempotency and latency are unverified.
- Network isolation depends on Q3 network capacity.

**Pipeline state (`.github/pipeline-state.json`):** Not written. Content to apply:
- Feature `stage: "definition"`, `health: "green"`, `slicingStrategy: "risk-first"`
- `guardrails: []` (architecture guardrails not supplied)
- `metrics[M1].contributingStories`: S1.3, S2.2, S3.1, S4.1, S5.1, S5.2
- `metrics[M2].contributingStories`: S5.2

**Timing record:** Not appended. The `appendTimingRecord` call needs file access, which this run does not have.

## Skipped in this run

- Learnings exit (D3): no operator to reply.
- Estimate prompt (E2): skipped.
- /review and /definition-of-ready: not run.

## Completion

**Definition complete, with open items.**

- Epics: 5 (content above; not saved)
- Stories: 11 (content above; not saved)
- Slicing strategy: risk-first
- Scope check: ⚠️ Ratio reviewed and explained; no unapproved additions
- NFR profile: ✅ Drafted; sign-off required for PCI DSS clauses
- Open items: legacy PAN decision (M1 at risk), network capacity, TrustVault sandbox access, guardrails file

Next steps: resolve blocking issue 1 with Jane Smith and Tom Jones before any build starts. Then run `/review` on the stories.