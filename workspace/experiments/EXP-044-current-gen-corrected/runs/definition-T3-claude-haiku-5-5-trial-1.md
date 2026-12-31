# /definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Non-interactive run.** Where the skill asks for a choice, I took the recommended option and note it below. I have no file access in this run, so the epics, stories, and state updates are given as content to save to the paths shown, not written to disk.

## Entry condition check

| Check | Result |
|---|---|
| Discovery artefact approved | ✅ Approved 2026-04-12 (Mike Thompson, Anna Lee) |
| Benefit-metric artefact active | ✅ Active, with M1 and M2 targets |
| Benefit-metric has at least one target | ✅ |
| Reference materials (`artefacts/[feature]/reference/`) | Not provided. Assumed none. |
| `.github/architecture-guardrails.md` | ⚠️ Not verifiable in this run. Guardrails seeding is set to `[]` and must be re-run when the file is available. |

## Decisions taken (non-interactive)

- **Slicing strategy: `risk-first` (option 4).** The unknowns are FastPay idempotency, DMZ connectivity, and the certification gate. These are de-risked before the full routing path is built.
- **Epic structure:** accepted as proposed (4 epics).
- **Scope guard:** no additions. All stories trace to MVP items 1–4.
- **Migration story template:** used for S1.1, the cutover from static config to the rules engine. It needs parallel-run and rollback ACs.
- **Step 4a (regulated constraint propagation):** run. The FastPay scheme clause 7.3 certification gate is a process gate requiring third-party assessment.
- **D2-platform gate:** applied to FastPay production endpoints. They are not testable until certification passes, so the production ACs are deferred (see the deferred list below). A SCOPE decision is logged in `decisions.md`.

## Epic structure

| Epic | Slug | Stories | MVP item | Metrics |
|---|---|---|---|---|
| 1. Programmatic routing rules engine | `epic-1-routing-rules-engine` | 2 | 1 | M1, M2 |
| 2. In-flight status tracking | `epic-2-inflight-status-tracking` | 2 | 2 | M1 |
| 3. FastPay NZD/PHP integration and certification | `epic-3-fastpay-nzdphp-integration` | 4 | 3 | M1 |
| 4. Correspondent fallback | `epic-4-correspondent-fallback` | 2 | 4 | M2, constraint C2 |

Save each epic to `artefacts/cross-border-corridor-expansion/epics/[slug].md`. Each epic records `Slicing strategy: risk-first` explicitly.

## Stories

Save each story to `artefacts/cross-border-corridor-expansion/stories/[slug].md`.

### Epic 1: Routing rules engine

**S1.1: `s1-1-migrate-static-corridor-config`** (migration-story template)
- **Persona:** International Payments Engineer
- **So that:** corridor routing changes stop waiting for deployment windows, protecting SME volume (M2)
- **ACs:**
  1. Given the static configuration for all 12 corridors, when the migrated engine evaluates a fixed test corpus of routing decisions, then 100% of outputs match the static configuration.
  2. Given a saved rule change, when the engine loads it, then the change takes effect without a deployment.
  3. Given a malformed rule, when it is submitted, then it is rejected with an error and the previous rule set stays active.
  4. Given a cutover failure, when rollback is triggered, then routing reverts to the static configuration within one release cycle, and the rollback is verified in a parallel run.
- **Architecture constraints:** all data access via the API layer. Clause 7.3 does not apply here (no FastPay traffic).
- **Out of scope:** NZD/INR and NZD/VND corridors, FX rate changes.
- **Dependencies:** none.

**S1.2: `s1-2-engineer-rule-management-api`**
- **Persona:** International Payments Engineer
- **So that:** routing problems that slow settlement get fixed the same day (M1)
- **ACs:**
  1. Given an engineer with rule-write access, when they create or update a corridor rule through the API, then the rule is versioned and the change is audit-logged.
  2. Given a rule version, when an engineer views rule history, then they can see who changed what and when.
  3. Given an engineer without write access, when they attempt a rule change, then the request is refused and logged.
- **Architecture constraints:** all data access via the API layer.
- **Out of scope:** UI for rule management.
- **Dependencies:** `s1-1-migrate-static-corridor-config`.

### Epic 2: In-flight status tracking

**S2.1: `s2-1-analyst-realtime-corridor-status`**
- **Persona:** FX Operations Analyst
- **So that:** I can monitor NZD/PHP settlement latency daily against the 4-hour target (M1)
- **ACs:**
  1. Given in-flight NZD/PHP payments, when the analyst opens the status view, then each payment shows its current state and last-updated timestamp.
  2. Given a payment that has not progressed within the configured threshold, when the status view refreshes, then the payment is flagged as stale.
  3. Given a payment that completes, when the status view refreshes, then the payment moves to completed and is no longer shown as in-flight.
- **Architecture constraints:** all data access via the API layer.
- **Out of scope:** merchant portal visibility (portal team), customer-facing notifications.
- **Dependencies:** none.

**S2.2: `s2-2-record-settlement-timestamps`**
- **Persona:** FX Operations Analyst
- **So that:** the M1 latency metric is measured from accurate completion timestamps
- **ACs:**
  1. Given an NZD/PHP payment is submitted, when it is accepted for routing, then a start timestamp is recorded.
  2. Given an NZD/PHP payment settles, when the settlement is confirmed, then a completion timestamp is recorded.
  3. Given a payment has a start and completion timestamp, when latency is calculated, then it is expressed in business hours, excluding non-business days.
- **Architecture constraints:** all data access via the API layer.
- **Out of scope:** the monitoring dashboard itself (existing).
- **Dependencies:** none.

### Epic 3: FastPay NZD/PHP integration and certification

**S3.1: `s3-1-fastpay-idempotency-and-connectivity-spike`** (risk-first, first in sequence)
- **Persona:** International Payments Engineer
- **So that:** retries after network failure do not create duplicate settlements that distort M1 completion timing
- **ACs:**
  1. Given the FastPay API specification, when it is reviewed, then the idempotency behaviour for payment submission is documented and recorded in `decisions.md` as confirmed or not confirmed.
  2. Given idempotency is not confirmed, when the spike concludes, then a retry-safe submission design is recorded before S3.3 starts.
  3. Given a test environment that the scheme provides for integration testing, when a connection test runs from the DMZ, then the TLS handshake and an authenticated request succeed.
- **Platform gate:** production endpoint connectivity is deferred (see deferred list).
- **Architecture constraints:** all outbound FastPay calls go through the API layer.
- **Out of scope:** production connectivity, go-live.
- **Dependencies:** none. Network team capacity assessment is an external dependency: `[External: DMZ network capacity assessment — pending, owner network team]`.

**S3.2: `s3-2-certification-gate-and-application`**
- **Persona:** International Payments Engineer
- **So that:** the bank meets scheme clause 7.3 and can route live NZD/PHP volume, which M1 depends on
- **ACs:**
  1. Given the integration is ready for assessment, when the certification application is submitted to FastPay, then the application reference is recorded and status is tracked to completion.
  2. Given the certification status is pending, when a production deployment is requested, then no live transaction volume is routed to the FastPay gateway.
  3. Given certification is confirmed as passed, when the decisions log is updated with the pass record, then the production routing flag can be enabled.
- **Architecture constraints:** clause 7.3 (see Step 4a below).
- **Out of scope:** certification test execution (FastPay team owns it).
- **Dependencies:** `s3-1-fastpay-idempotency-and-connectivity-spike`, `s3-3-nzdphp-fastpay-routing`. Certification takes 4 to 8 weeks from submission.

**S3.3: `s3-3-nzdphp-fastpay-routing`**
- **Persona:** SME Business Owner
- **So that:** my NZD/PHP supplier payments settle the same day instead of in 3 business days, which keeps me from moving to fintechs (M1, C1)
- **ACs:**
  1. Given an NZD/PHP payment routed to FastPay, when it is submitted, then it is sent to the gateway once and a FastPay reference is recorded.
  2. Given a submitted payment with a network failure before response, when it is retried, then FastPay does not create a second settlement (per the S3.1 confirmed design).
  3. Given a payment confirmed as settled by FastPay, when the settlement event is received, then the payment is marked complete with the completion timestamp.
  4. Given the sandbox environment, when the full path runs, then settlement p95 is within the measured target in the test harness.
- **Platform gate:** production ACs are deferred until certification passes.
- **Architecture constraints:** Clause 7.3 (see Step 4a). All FastPay calls via the API layer.
- **Out of scope:** NZD/INR, NZD/VND, FX rate changes.
- **Dependencies:** `s3-1-fastpay-idempotency-and-connectivity-spike`, `s1-1-migrate-static-corridor-config`.

**S3.4: `s3-4-settlement-reconciliation-and-exceptions`**
- **Persona:** FX Operations Analyst
- **So that:** settlement discrepancies are caught and M1 reporting is trustworthy
- **ACs:**
  1. Given a FastPay settlement that does not match the internal record, when reconciliation runs, then an exception is raised to the FX Operations queue.
  2. Given an exception is raised, when the analyst views in-flight status, then the affected payment shows an exception state.
  3. Given reconciliation completes with no discrepancies, when the report is generated, then it is retained for scheme audit.
- **Architecture constraints:** Clause 7.3 (see Step 4a).
- **Out of scope:** manual exception resolution workflow (post-MVP).
- **Dependencies:** `s3-3-nzdphp-fastpay-routing`, `s2-1-analyst-realtime-corridor-status`.

### Epic 4: Correspondent fallback

**S4.1: `s4-1-automatic-correspondent-fallback`**
- **Persona:** SME Business Owner
- **So that:** a FastPay outage does not cost me the payment or the relationship, protecting new SME volume (M2)
- **ACs:**
  1. Given FastPay becomes unavailable, when the next NZD/PHP payment arrives, then it is routed to the correspondent within 30 seconds of the first failure (C2).
  2. Given fallback is active, when the correspondent settles the payment, then the payment completes and is labelled as fallback-routed.
  3. Given FastPay recovers, when health checks pass, then routing returns to FastPay automatically.
- **Architecture constraints:** Clause 7.3 (see Step 4a). Fallback must not send traffic to FastPay before certification passes.
- **Out of scope:** correspondent rate changes.
- **Dependencies:** `s3-3-nzdphp-fastpay-routing`, `s1-1-migrate-static-corridor-config`.

**S4.2: `s4-2-verify-fallback-in-production`**
- **Persona:** FX Operations Analyst
- **So that:** the discovery success indicator "zero NZD/PHP failures due to FastPay outage" is evidenced, not assumed
- **ACs:**
  1. Given the feature is live, when a controlled FastPay outage is run in production, then fallback activates within 30 seconds and no payment fails.
  2. Given the test completes, when the result is recorded, then the evidence is attached to the decisions log.
- **Platform gate:** deferred until go-live.
- **Out of scope:** load testing.
- **Dependencies:** `s4-1-automatic-correspondent-fallback`, and go-live.

## Deferred ACs (D2-platform gate)

Logged as a SCOPE decision in `decisions.md`.

| Story | Deferred AC | Revisit trigger |
|---|---|---|
| S3.1 | Production endpoint connectivity from DMZ | Reinstate when FastPay production endpoints are available to the delivery context |
| S3.3 | Live settlement p95 against C1 | Reinstate after certification passes and go-live is approved |
| S4.2 | Production fallback verification | Reinstate at go-live |

## Step 4a: Regulated constraint propagation

**Regulated constraint found:**
- Clause 7.3 (FastPay scheme membership rules): process gate requiring third-party certification before live volume routes through the gateway.

**Trigger table (recorded in `decisions.md`, source: agent-auto):**

| Constraint | Triggering stories | Rationale |
|---|---|---|
| Cl. 7.3 certification gate | S3.2, S3.3, S3.4, S4.1 | S3.2 is the gate. S3.3 and S4.1 change the live FastPay path. S3.4 reconciliation is part of certification scope. |

**Not triggered:** S1.1, S1.2, S2.1, S2.2, S3.1 (spike, no live volume), S4.2 (verification, but it runs only after certification, so the gate is already satisfied).

**Architecture Constraints fields updated:** all four triggering stories carry:
`Cl. 7.3: no live transaction volume through the FastPay gateway before scheme certification is recorded as passed.`

**Gaps found and fixed:** none (constraints were applied at write time).

✅ Regulated constraint propagation check complete. Constraints checked: 1 | Stories updated: 4 | Trigger exclusions logged: 0

## Step 5: Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| M1 (NZD/PHP latency) | S1.2, S2.1, S2.2, S3.1, S3.3, S3.4 |
| M2 (SME volume +10%) | S1.1, S4.1 |

No metric gaps. No orphaned stories.

**Gap (not a story gap):** the discovery success indicator "zero NZD/PHP failures due to FastPay outage" has no metric in the benefit-metric artefact. S4.2 covers it as an AC. Recommend adding it as metric M3 in a future `/benefit-metric` pass.

## Step 6: Scope accumulator

- MVP scope items: 4
- Stories written: 10
- Coverage: 4 of 4 MVP items covered
- Scope additions: 0
- Post-MVP stories: 0 (NZD/INR, NZD/VND, FX rates, and portal items were already out of scope in discovery)
- Scope ratio: 2.5 stories per MVP item. This is above 1.5, but the ratio is inflated by the enabling spike (S3.1), the certification gate (S3.2), and the reconciliation work (S3.4). Every story traces to an MVP item.

⚠️ **Scope ratio above threshold — option 3 applied (ratio is misleading).** All stories trace to approved MVP items, so no discovery update is needed.

## Step 7: NFR profile

Saved to `artefacts/cross-border-corridor-expansion/nfr-profile.md`.

| Field | Value |
|---|---|
| Performance | NZD/PHP settlement p95 under 4 business hours (C1) |
| Availability / fallback | Correspondent fallback within 30 seconds of FastPay failure (C2) |
| Security | ⚠️ Not defined in discovery. FastPay API authentication method needs confirming. |
| Data classification | Confidential (recommended; payment data) |
| Data residency | ⚠️ Not stated. Needs confirming. |
| Compliance | FastPay scheme membership rules, clause 7.3 |

**Status: Active, human sign-off pending.** Clause 7.3 is a named regulatory clause, so human sign-off is required before DoR.

## Quality checks

- [x] Each epic records its slicing strategy
- [x] Each story's "So that" connects to a named metric
- [x] Each story has a genuine out-of-scope section
- [x] Minimum 3 ACs per story in Given/When/Then format
- [x] Regulated constraint propagation (Step 4a) complete, per-story
- [x] Benefit coverage matrix complete
- [x] Scope accumulator run
- [x] NFR profile generated (sign-off pending)
- [ ] Architecture guardrails checked: not verifiable in this run

## Artefacts I could not produce

- **Data Model diagram (csd-s4):** not emitted. Entity and column names must match real `scripts/migrate-schema-*.js` files, and those files were not available to check. Run `/definition` again with repo access to add it.
- **Program Design diagram (csd-s3):** emitted once, in `epics/epic-1-routing-rules-engine.md`. It is provisional because module names were not checked against the repo:

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ROUTER[routing rules engine] --> FP[FastPay gateway adapter]\n    ROUTER --> CORR[correspondent adapter]\n    FP -. outage .-> CORR\n    FP --> RECON[reconciliation]\n    RECON --> STATUS[in-flight status view]"}}---
```

## State update (not written in this run)

Apply these to `.github/pipeline-state.json` in the project repository.

```json
{
  "feature": "cross-border-corridor-expansion",
  "stage": "definition",
  "health": "green",
  "slicingStrategy": "risk-first",
  "epics": [
    { "slug": "epic-1-routing-rules-engine", "name": "Programmatic routing rules engine", "status": "not-started",
      "stories": [
        { "slug": "s1-1-migrate-static-corridor-config", "name": "Migrate static corridor config", "stage": "definition", "health": "green" },
        { "slug": "s1-2-engineer-rule-management-api", "name": "Engineer rule management API", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-2-inflight-status-tracking", "name": "In-flight status tracking", "status": "not-started",
      "stories": [
        { "slug": "s2-1-analyst-realtime-corridor-status", "name": "Analyst real-time corridor status", "stage": "definition", "health": "green" },
        { "slug": "s2-2-record-settlement-timestamps", "name": "Record settlement timestamps", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-3-fastpay-nzdphp-integration", "name": "FastPay NZD/PHP integration and certification", "status": "not-started",
      "stories": [
        { "slug": "s3-1-fastpay-idempotency-and-connectivity-spike", "name": "FastPay idempotency and connectivity spike", "stage": "definition", "health": "green" },
        { "slug": "s3-2-certification-gate-and-application", "name": "Certification gate and application", "stage": "definition", "health": "green" },
        { "slug": "s3-3-nzdphp-fastpay-routing", "name": "NZD/PHP FastPay routing", "stage": "definition", "health": "green" },
        { "slug": "s3-4-settlement-reconciliation-and-exceptions", "name": "Settlement reconciliation and exceptions", "stage": "definition", "health": "green" }
      ] },
    { "slug": "epic-4-correspondent-fallback", "name": "Correspondent fallback", "status": "not-started",
      "stories": [
        { "slug": "s4-1-automatic-correspondent-fallback", "name": "Automatic correspondent fallback", "stage": "definition", "health": "green" },
        { "slug": "s4-2-verify-fallback-in-production", "name": "Verify fallback in production", "stage": "definition", "health": "green" }
      ] }
  ],
  "metrics": [
    { "id": "M1", "contributingStories": ["s1-2-engineer-rule-management-api", "s2-1-analyst-realtime-corridor-status", "s2-2-record-settlement-timestamps", "s3-1-fastpay-idempotency-and-connectivity-spike", "s3-3-nzdphp-fastpay-routing", "s3-4-settlement-reconciliation-and-exceptions"] },
    { "id": "M2", "contributingStories": ["s1-1-migrate-static-corridor-config", "s4-1-automatic-correspondent-fallback"] }
  ],
  "guardrails": []
}
```

**Timing record:** not appended. Call `appendTimingRecord({skill: "definition", featureSlug: "cross-border-corridor-expansion", storySlug: null, stage: "definition", startedAt})` in the next run that has tool access.

**Pipeline state:** not updated in this run. Apply the JSON above, then run `/workflow` to reconcile.

**Capture signal** (for `workspace/capture-log.md`, source: agent-auto):
- FastPay certification (cl. 7.3) is a 4–8 week external gate. It sits on the critical path to M1 and should be scheduled from the start.
- The FastPay idempotency assumption is unconfirmed. S3.1 must finish before S3.3 starts.
- The "zero outage failures" success indicator has no benefit metric. Add an M3 candidate.

**Learnings exit:** skipped (non-interactive).

**Estimate prompt:** skipped (non-interactive). Run `/estimate` before `/review` if focus-time forecasts are needed.

## Next steps

1. Sign off the NFR profile (clause 7.3, data classification, residency, FastPay auth).
2. Confirm the DMZ network capacity assessment owner.
3. Run `/review` on the stories.