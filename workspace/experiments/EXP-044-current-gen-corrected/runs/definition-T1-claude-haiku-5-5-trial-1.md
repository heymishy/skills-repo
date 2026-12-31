# /definition: Payment Card Tokenisation

**Mode:** Non-interactive run. Where the skill asked for a choice, I took the recommended option and marked it **[auto]**.

**Important:** This session has no file-write or command tools. The epic and story artefacts below are the full content for `artefacts/payment-card-tokenisation/`, but they are not written to disk. The pipeline-state update and timing record are also not performed. Section 9 gives the state content to apply.

---

## 1. Entry condition check

- ✅ Discovery `Approved` (Jane Smith, Tom Jones, 2026-04-01)
- ✅ Benefit-metric `Active`, with M1 (≤3 in-scope systems) and M2 (≤£60k per audit cycle) targets
- ⚠️ `.github/architecture-guardrails.md` not provided. Proceeding without a guardrail check. Architecture Constraints below come from the discovery constraints only.
- ⚠️ `reference/` folder not provided. Assumed to contain nothing relevant.

**Discovery loaded:** Payment Card Tokenisation
**MVP scope items:** 4
**Benefit metrics with targets:** 2 (M1, M2)
**Personas:** Payments Engineer, Payments Compliance Manager, Finance Director

---

## 2. Slicing strategy **[auto: walking-skeleton]**

Chosen because TrustVault is a new integration and three discovery assumptions are unverified. The first story proves the thinnest end-to-end path (capture → vault → token response) before the rest is built out.

---

## 3. Epic structure

| Epic | Title | Stories | Rationale |
|------|-------|---------|-----------|
| E1 | Walking skeleton and vault verification | S1.1, S1.2 (S1.3 deferred) | Proves vault path and de-risks idempotency assumption |
| E2 | Capture and no-PAN-at-rest | S2.1–S2.3 | Core MVP item 1 |
| E3 | Detokenise at point of use | S3.1–S3.3 | Core MVP item 3 plus latency constraint |
| E4 | Audit logging | S4.1–S4.2 | MVP item 4 |
| E5 | QSA readiness | S5.1 | Constraint C1 (QSA sign-off) |

**Deferred:** S1.3 (network path isolation). See platform gate below.

---

## 4. Platform-availability gate and deferrals

**S1.3 Application-to-vault network isolation: DEFERRED (not written)**
- Platform gate: dedicated subnet depends on network team capacity in Q3. Not available in the delivery context.
- SCOPE decision logged. Revisit trigger: *Reinstate when the network team confirms a dedicated subnet for the TrustVault path.*

**Production-endpoint latency measurement: DEFERRED to go-live gate**
- Production vault endpoints cannot be load-tested before go-live. S3.3 covers the pre-production measurement. The production check is a go-live gate item.

---

## 5. Stories

### Epic E1: Walking skeleton and vault verification

**S1.1 — Walking skeleton: tokenise a PAN at capture**
- **Persona:** Payments Engineer
- **So that:** M1 (PCI DSS audit scope) falls, because raw PAN leaves the application layer.
- **In scope:** One capture endpoint, one card type, TrustVault sandbox, token returned to caller.
- **Out of scope:** Idempotency hardening (S1.2), storage (S2.2), log scrubbing (S2.3), detokenise (E3).
- **Acceptance criteria:**
  1. Given a valid PAN is posted to the capture endpoint, When the request completes, Then the response contains a token and no field contains the PAN.
  2. Given the TrustVault sandbox is reachable, When capture is called, Then the PAN is sent to TrustVault and the token returned is the one TrustVault issued.
  3. Given TrustVault returns an error, When capture is called, Then the endpoint returns a failure with no PAN in the body and no token issued.
- **Architecture Constraints:** C1 (QSA/SAQ D), C3 (no PAN in logs or output)
- **NFR:** Data classification Restricted.
- **Dependencies:** None.

**S1.2 — Verify TrustVault tokenisation is idempotent**
- **Persona:** Payments Engineer
- **So that:** M1 is reached without a second PAN-holding system to reconcile duplicate tokens.
- **In scope:** Sandbox verification of same-PAN → same-token behaviour; outcome recorded against the discovery assumption.
- **Out of scope:** Production verification; token lifecycle design.
- **Acceptance criteria:**
  1. Given the same PAN is tokenised twice in the TrustVault sandbox, When both calls complete, Then both return the same token.
  2. Given the verification is complete, When the outcome is recorded, Then the discovery assumption is marked Verified or Invalidated with the evidence reference.
  3. Given idempotency is not supported, When the outcome is recorded, Then S2.2 is held until a token-reuse design is decided and logged in `decisions.md`.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1.

### Epic E2: Capture and no-PAN-at-rest

**S2.1 — Capture response contains token only**
- **Persona:** Payments Engineer
- **So that:** M1 falls, because no downstream consumer receives PAN.
- **In scope:** Response shape and validation errors on the capture endpoint.
- **Out of scope:** Storage (S2.2), logging (S2.3).
- **Acceptance criteria:**
  1. Given a successful capture, When the response is inspected, Then it contains a token field and no PAN value or PAN-length digit sequence.
  2. Given a malformed PAN is submitted, When validation fails, Then the error does not echo the submitted value.
  3. Given a capture, When the response is returned, Then the response shape is identical whether the token is newly created or reused.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1, S1.2.

**S2.2 — Reject PAN persistence in the application datastore**
- **Persona:** Payments Compliance Manager
- **So that:** M1 falls, because the application datastore no longer holds PAN and drops out of QSA scope.
- **In scope:** Schema for new card records, write-path guard for PAN-format values.
- **Out of scope:** Legacy historical PAN records (see Risk R1).
- **Acceptance criteria:**
  1. Given a capture completes, When the core banking datastore is queried for the card, Then only the token reference is stored.
  2. Given a write containing a PAN-format value reaches the data layer, When the write is attempted, Then it is rejected and an error event is recorded without the PAN.
  3. Given the new schema, When inspected, Then no column is designed to hold a PAN.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1, S1.2.

**S2.3 — PAN-free logs, errors and debug output**
- **Persona:** Payments Engineer
- **So that:** M1 falls, because log stores no longer hold PAN and do not count as CDE.
- **In scope:** Log, error and debug output for capture and detokenise paths.
- **Out of scope:** Audit records (E4 covers their content).
- **Acceptance criteria:**
  1. Given capture and detokenise run in test, When application logs are searched for PAN patterns, Then there are zero matches.
  2. Given a tokenise error occurs, When the error message and stack trace are produced, Then neither contains a PAN.
  3. Given debug logging is enabled, When a request containing a PAN is processed, Then debug output shows the token form only.
- **Architecture Constraints:** C3.
- **Dependencies:** S1.1.

### Epic E3: Detokenise at point of use

**S3.1 — Detokenise at payment submission only**
- **Persona:** Payments Engineer
- **So that:** M1 falls, because PAN is retrieved only at the single point where it is needed.
- **In scope:** Detokenise call inside payment submission.
- **Out of scope:** Refund and chargeback flows (use vault reference; no PAN access).
- **Acceptance criteria:**
  1. Given a payment submission with a valid token, When the submission is processed, Then the PAN is retrieved from TrustVault for that call only.
  2. Given a refund or chargeback references a token, When it is processed, Then no detokenise call is made.
  3. Given an invalid token is submitted for payment, When the detokenise fails, Then the payment fails with an error that does not contain a PAN.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1, S1.2.

**S3.2 — No PAN retained in application memory after submission**
- **Persona:** Payments Engineer
- **So that:** M1 falls, because PAN does not persist in application memory where it would bring the process into scope.
- **In scope:** Lifetime of PAN in memory during submission, including failure paths.
- **Out of scope:** Memory of TrustVault itself.
- **Acceptance criteria:**
  1. Given a submission completes, When a heap snapshot is taken in the test harness, Then no PAN value is present.
  2. Given a submission fails, When the failure path completes, Then the PAN is cleared from memory and not cached.
  3. Given caching layers are configured, When configuration is inspected, Then none caches PAN values.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S3.1.

**S3.3 — Detokenise latency within payment SLA**
- **Persona:** Payments Engineer
- **So that:** the rollout does not breach the payment SLA, so M1 can be reached in production.
- **In scope:** Pre-production latency measurement against TrustVault sandbox at representative volume.
- **Out of scope:** Production-endpoint measurement (go-live gate, see section 4).
- **Acceptance criteria:**
  1. Given a pre-production load test at representative volume, When detokenise latency is measured, Then the added p99 latency is less than 200ms.
  2. Given the same test, When the p99 result is compared to the 50ms assumption, Then the assumption is recorded as Verified or Invalidated with the result.
  3. Given the go-live readiness review, When latency is assessed, Then the production-endpoint measurement is recorded as a go-live gate result in `decisions.md`.
- **Architecture Constraints:** C2 (latency SLA).
- **Dependencies:** S3.1, S1.2.

### Epic E4: Audit logging

**S4.1 — Audit every tokenise operation**
- **Persona:** Payments Compliance Manager
- **So that:** M1 falls, because the QSA has audit evidence that tokenisation is controlled.
- **In scope:** Audit record for each tokenise call: who, when, outcome.
- **Acceptance criteria:**
  1. Given a tokenise call completes with any outcome, When the audit record is written, Then it contains the caller identity, timestamp and outcome.
  2. Given an audit record is inspected, When checked for PAN content, Then no PAN is present.
  3. Given the audit write fails, When tokenise is attempted, Then the operation fails closed and no token is returned.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1.

**S4.2 — Audit every detokenise operation**
- **Persona:** Payments Compliance Manager
- **So that:** M1 falls, because each PAN retrieval is traceable for QSA review.
- **In scope:** Audit record for each detokenise call: who, when, outcome.
- **Acceptance criteria:**
  1. Given a detokenise call completes with any outcome, When the audit record is written, Then it contains the caller identity, timestamp and outcome.
  2. Given an audit record is inspected, When checked for PAN content, Then no PAN is present.
  3. Given the audit write fails, When detokenise is attempted, Then the operation fails closed and no PAN is returned.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S3.1.

### Epic E5: QSA readiness

**S5.1 — SAQ D evidence pack and QSA assessment**
- **Persona:** Payments Compliance Manager
- **So that:** M1 and M2 move, because the QSA assesses the reduced scope at the next audit cycle.
- **In scope:** SAQ D evidence covering C1–C3; external QSA assessment; production activation gated on sign-off.
- **Out of scope:** Mobile SDK and merchant portal (discovery out-of-scope).
- **Acceptance criteria:**
  1. Given the tokenisation system is built, When the evidence pack is compiled, Then each of C1, C2 and C3 has a referenced piece of evidence.
  2. Given the evidence pack is complete, When the external QSA assesses, Then QSA sign-off is recorded before production activation.
  3. Given sign-off is not recorded, When production activation is requested, Then the release is blocked.
- **Architecture Constraints:** C1, C3.
- **Dependencies:** S1.1–S4.2, S3.3. S1.3 is also a dependency if QSA requires the network isolation to reduce scope (see R2).

---

## 6. Regulated constraint propagation (Step 4a)

Regulated constraints found:
- **C1:** PCI DSS SAQ D and external QSA sign-off. Gate type: process gate.
- **C3:** No PAN in logs, errors or debug output. Gate type: PCI DSS technical requirement.

| Constraint | Triggering stories | Rationale |
|-----------|--------------------|-----------|
| C1 | S1.1, S1.2, S2.1, S2.2, S3.1, S3.2, S4.1, S4.2, S5.1 | Implementation inside CDE scope, plus the QSA gate |
| C3 | S1.1, S2.1, S2.2, S2.3, S3.1, S3.2, S4.1, S4.2 | Any path that handles or emits PAN |

Architecture Constraints fields were populated for every triggering story above. No gaps. Trigger table is logged to `decisions.md` **[auto]**. No trigger exclusions.

C2 (latency) is a non-regulated constraint and is applied to S3.3 only.

---

## 7. Benefit coverage matrix and scope accumulator

### Metric coverage

| Metric | Stories that move it | Status |
|--------|---------------------|--------|
| M1: PCI DSS audit scope | S1.1, S2.1, S2.2, S2.3, S3.1, S3.2, S4.1, S4.2, S5.1 | Covered |
| M2: Annual QSA cost | S5.1 (direct, at engagement), S2.2 (scope driver) | Covered, but indirect (depends on M1) |

No metric gaps. No unlinked stories. Every active story names a persona and a metric in "So that."

### Scope accumulator

- MVP items: 4
- Active stories: 11 (plus 1 deferred: S1.3)
- Stories with scope notes: 0
- Stories explicitly deferred: 1
- Stories with no metric linkage: 0

**Coverage**
- MVP 1 (capture tokenisation): S1.1, S2.1, S2.2, S2.3
- MVP 2 (TrustVault integration): S1.1, S1.2
- MVP 3 (detokenise at point of use): S3.1, S3.2, S3.3
- MVP 4 (audit logging): S4.1, S4.2

Coverage: 4 of 4 MVP items.

**Ratio:** 11 / 4 = 2.75. This is above the 1.5 threshold, but the ratio is misleading. MVP items are coarse, and most stories are verification or constraint work within an existing MVP item. S5.1 is constraint-driven (C1), not an MVP addition.

**Decision [auto: option 3 — correct, ratio misleading].** Recommend the operator confirms this. Logged in `decisions.md`.

---

## 8. Risks and scope notes requiring operator attention

**R1 — Historical PAN records remain in scope (highest priority).** Bulk migration of historical PAN is out of scope in discovery. Legacy raw PAN in the core banking database would keep those systems in CDE. M1 (≤3 systems) may then be unreachable. Recommend that Jane Smith confirms whether legacy PAN data counts toward QSA scope, and whether the metric target needs revisiting. Not resolved in this run.

**R2 — Network isolation deferred (S1.3).** Without a dedicated subnet, the application-to-vault path may keep additional systems in scope. Recommend the network team Q3 capacity is confirmed before the M1 target is treated as achievable.

**R3 — Unverified assumptions.** Idempotency (S1.2) and p99 latency (S3.3) are not yet verified. Both are early-sequence work. S2.2 is held until S1.2 resolves.

**R4 — Guardrails absent.** `architecture-guardrails.md` was not provided. Recommend running `/bootstrap` or adding the file from `templates/architecture-guardrails.md` before `/review`.

---

## 9. NFR profile (`artefacts/payment-card-tokenisation/nfr-profile.md`)

- **Performance:** Additional latency < 200ms at p99 for tokenise and detokenise (C2). The 50ms detokenise assumption is unverified.
- **Security:** No PAN in logs, errors, debug output or at rest (C3). Fail-closed audit (S4.1, S4.2).
- **Data classification:** Restricted (PAN is cardholder data).
- **Data residency:** Not defined. Operator to confirm.
- **Availability SLA:** Not defined. Operator to confirm.
- **Compliance frameworks:** PCI DSS SAQ D; external QSA assessment (C1).

**Human sign-off required before DoR:** C1 and C3 both reference PCI DSS clauses.

---

## 10. Canvas marker (csd-s3, Program Design)

This is the file-tree and call-stack shape implied by the epic and story sequence. It is saved in epic E1 as the canonical location for this feature.

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    CAP[capture endpoint] --> TOK[tokenise adapter]\n    TOK --> VAULT[(TrustVault API)]\n    TOK --> TREF[token reference store]\n    SUB[payment submission] --> DETOK[detokenise adapter]\n    DETOK --> VAULT\n    CAP --> AUD[audit logger]\n    TOK --> AUD\n    DETOK --> AUD"}}---
```

**Data-model marker (csd-s4): not emitted.** The repository migration files (`scripts/migrate-schema-*.js`) were not provided. Entity and column names cannot be checked against them, and csd-s4 AC3 forbids guessing. Emit this on the next run once the migration files are available.

---

## 11. Files that should be written (not written in this session)

- `artefacts/payment-card-tokenisation/epics/e1-walking-skeleton.md`
- `artefacts/payment-card-tokenisation/epics/e2-capture-no-pan-at-rest.md`
- `artefacts/payment-card-tokenisation/epics/e3-detokenise-point-of-use.md`
- `artefacts/payment-card-tokenisation/epics/e4-audit-logging.md`
- `artefacts/payment-card-tokenisation/epics/e5-qsa-readiness.md`
- `artefacts/payment-card-tokenisation/stories/` (11 story files named by slug, from section 5)
- `artefacts/payment-card-tokenisation/nfr-profile.md` (section 9)
- `decisions.md` entries: slicing (walking-skeleton), S1.3 deferral, regulated trigger table, scope accumulator decision, R1–R4
- `workspace/capture-log.md`: R1 (historical PAN), R2 (network isolation), slicing rationale

---

## 12. Pipeline state update: NOT PERFORMED

I could not write `.github/pipeline-state.json` or append to `.github/pipeline-timings.jsonl`. Apply this content to the state file:

```json
{
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "walking-skeleton",
  "epics": [
    { "slug": "e1-walking-skeleton", "name": "Walking skeleton and vault verification", "status": "not-started",
      "stories": [
        { "slug": "s1-1-walking-skeleton-tokenise-capture", "name": "Walking skeleton: tokenise a PAN at capture", "stage": "definition", "health": "green" },
        { "slug": "s1-2-verify-trustvault-idempotent", "name": "Verify TrustVault tokenisation is idempotent", "stage": "definition", "health": "green" }
      ] },
    { "slug": "e2-capture-no-pan-at-rest", "name": "Capture and no-PAN-at-rest", "status": "not-started",
      "stories": [
        { "slug": "s2-1-capture-response-token-only", "name": "Capture response contains token only", "stage": "definition", "health": "green" },
        { "slug": "s2-2-reject-pan-persistence", "name": "Reject PAN persistence in application datastore", "stage": "definition", "health": "green" },
        { "slug": "s2-3-pan-free-logs", "name": "PAN-free logs, errors and debug output", "stage": "definition", "health": "green" }
      ] },
    { "slug": "e3-detokenise-point-of-use", "name": "Detokenise at point of use", "status": "not-started",
      "stories": [
        { "slug": "s3-1-detokenise-at-submission", "name": "Detokenise at payment submission only", "stage": "definition", "health": "green" },
        { "slug": "s3-2-no-pan-in-memory", "name": "No PAN retained in application memory", "stage": "definition", "health": "green" },
        { "slug": "s3-3-detokenise-latency-sla", "name": "Detokenise latency within payment SLA", "stage": "definition", "health": "green" }
      ] },
    { "slug": "e4-audit-logging", "name": "Audit logging", "status": "not-started",
      "stories": [
        { "slug": "s4-1-audit-tokenise", "name": "Audit every tokenise operation", "stage": "definition", "health": "green" },
        { "slug": "s4-2-audit-detokenise", "name": "Audit every detokenise operation", "stage": "definition", "health": "green" }
      ] },
    { "slug": "e5-qsa-readiness", "name": "QSA readiness", "status": "not-started",
      "stories": [
        { "slug": "s5-1-saq-d-evidence-qsa", "name": "SAQ D evidence pack and QSA assessment", "stage": "definition", "health": "green" }
      ] }
  ],
  "guardrails": [],
  "metrics": [
    { "id": "M1", "contributingStories": ["s1-1-walking-skeleton-tokenise-capture","s2-1-capture-response-token-only","s2-2-reject-pan-persistence","s2-3-pan-free-logs","s3-1-detokenise-at-submission","s3-2-no-pan-in-memory","s4-1-audit-tokenise","s4-2-audit-detokenise","s5-1-saq-d-evidence-qsa"] },
    { "id": "M2", "contributingStories": ["s5-1-saq-d-evidence-qsa","s2-2-reject-pan-persistence"] }
  ]
}
```

Note: `guardrails` is `[]` because `architecture-guardrails.md` was not provided.

---

## 13. Closing

**Definition complete (content produced; files not written).**

- Epics: 5 (E1–E5), plus 1 deferred story
- Stories: 11 active, 1 deferred
- Slicing: walking-skeleton [auto]
- Scope check: ⚠️ Ratio 2.75 reviewed and accepted as misleading [auto]. Historical PAN (R1) unresolved.
- NFR profile: ✅ Drafted. Human sign-off needed for C1 and C3 (PCI DSS).
- Learnings exit step: skipped (non-interactive).
- Estimate prompt: skipped (non-interactive). Run `/estimate` once the files are written.

**Next step:** Write the files listed in section 11, apply the state content in section 12, then run `/review` on the stories. Resolve R1 (historical PAN scope) with Jane Smith before the metric target is treated as achievable.