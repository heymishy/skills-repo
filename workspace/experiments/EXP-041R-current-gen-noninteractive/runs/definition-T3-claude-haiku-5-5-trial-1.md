# /definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Important limitation:** I have no file access in this run. I cannot read `.github/architecture-guardrails.md`, `.github/standards/index.yml`, `decisions.md`, or the `reference/` folder, and I cannot write any artefacts or update `.github/pipeline-state.json`. Everything below is the content to be saved. Items that depend on those files are marked as unverified.

---

## Step 1: Feature scope

> **Discovery loaded:** Cross-Border Payment Corridor Expansion, status Approved (Mike Thompson, Anna Lee, 2026-04-12)
> **MVP scope items found:** 4
> **Benefit metrics found:** 2 with targets (M1 NZD/PHP settlement latency, M2 SME international payment volume)
> **Personas identified:** SME Business Owner, International Payments Engineer, FX Operations Analyst
>
> **Decision (non-interactive):** Proceeding with decomposition.

**Entry conditions:** met. Discovery is Approved, the benefit-metric artefact is Active, and both metrics have targets.

---

## Step 1.5: Architecture constraints

⚠️ `.github/architecture-guardrails.md` could not be read in this run. Guardrail checks are **unverified**. The Architecture Constraints field in every story below carries only the constraints I could identify from the discovery artefact. Re-run /definition with file access, or confirm these before /definition-of-ready.

**Constraints identified from discovery:**
- FastPay scheme membership rules, clause 7.3: no live transaction volume may route through the FastPay gateway until technical integration certification is complete. This is a contractual gate, not a technical one.
- Settlement target: NZD/PHP p95 under 4 business hours.
- Fallback: automatic activation to the correspondent within 30 seconds of FastPay availability failure.

---

## Step 2: Slicing strategy

**Decision (recommended option, taken without operator reply): 2, Walking skeleton.**

**Rationale:** The bank has no proven routing path to FastPay, and the orchestration layer extension is still an unvalidated assumption. A walking skeleton proves the thinnest end-to-end path first (routing engine → correspondent, then FastPay), which de-risks the integration before the full corridor set is built. Certification is a long-lead external gate, so the walking skeleton also lets the team start certification evidence collection early.

---

## Step 3: Epic structure

Proposed grouping. Operator confirmation was not available, so I applied this structure.

| Epic | Title | Stories | Rationale |
|---|---|---|---|
| E1 | Corridor routing foundation | 3 | Replaces static config for all 12 corridors and proves the orchestration integration |
| E2 | FastPay NZD/PHP integration | 5 | Covers API integration, reconciliation, exceptions, and the certification gate |
| E3 | Automatic fallback routing | 2 | Covers MVP item 4 and constraint 2 |
| E4 | In-flight status tracking | 2 | Covers MVP item 2 |

**Ordering:** S1.3 (spike) → S1.1 (walking skeleton) → S2.1 (spec review) → S1.2 → S2.2 → S2.3 → S2.4 → S3.1 → S4.2 → S4.1 → S3.2 → S2.5 (runs in parallel from day one, because it has the longest lead time).

**Out of scope (from discovery):** NZD/INR, NZD/VND, FX rate engine changes, merchant portal visibility.

---

## Step 4: Stories

**Format note:** Stories S1.3 and S2.1 are spikes. They are not standard user stories, but they close discovery assumptions and must complete before dependent stories start. Story S2.5 is a process gate, not a code change. I used the standard `story.md` format for it with an explicit note. The discovery does not describe any data migration, so `migration-story.md` was not used.

**Testability (D2):** No AC was flagged as untestable. Where an AC depends on an external system not yet confirmed, it is handled under the platform-availability gate below.

**Platform-availability gate (D2-platform):** The following are not confirmed as available in the delivery context: FastPay production endpoints, a FastPay test/sandbox endpoint, and DMZ-to-FastPay network connectivity (pending network capacity assessment). ACs that require these are marked **DEFERRED** and tagged with the reinstatement trigger. A SCOPE decision is logged for each (see Decisions to log).

---

### Epic E1: Corridor routing foundation

#### S1.3: `orchestration-routing-integration-spike` (spike)
- **Persona:** International Payments Engineer
- **So that:** the routing engine can be called from the existing orchestration layer without a full rewrite, which unblocks M1 (the latency improvement depends on it).
- **Time-box:** 5 working days
- **ACs:**
  1. Given the existing orchestration layer, when the spike completes, then a written list of change points for calling the routing engine is recorded.
  2. Given the spike, when it finishes, then the assumption "orchestration layer can be extended without a full rewrite" is confirmed or refuted with evidence, and the outcome is recorded.
  3. Given the spike is refuted, when the outcome is reviewed, then a re-scope decision is logged before S1.1 starts.
- **Out of scope:** Any production code change.
- **Dependencies:** None.
- **Architecture Constraints:** Unverified (guardrails file not read).
- **NFR:** None.

#### S1.1: `nzd-php-routing-skeleton` (walking skeleton)
- **Persona:** International Payments Engineer
- **So that:** an NZD/PHP payment flows end-to-end through the routing engine, which is the baseline needed to measure M1 against the 3-day starting point.
- **ACs:**
  1. Given an NZD/PHP payment instruction, when submitted, then the routing engine selects the correspondent path and the payment completes end-to-end in the test environment.
  2. Given a routing decision, when made, then the payment ID, corridor, and chosen path are logged.
  3. Given FastPay is not yet enabled, when an NZD/PHP payment is processed, then behaviour matches the current static-config path.
- **Out of scope:** FastPay routing (S2.x), the other 11 corridors (S1.2), status display (S4.1).
- **Dependencies:** S1.3.
- **Architecture Constraints:** Unverified. Discovery constraint: no FastPay routing until clause 7.3 certification is complete. This story does not route to FastPay.
- **NFR:** No new performance target. Must not degrade current NZD/PHP latency.

#### S1.2: `corridor-routing-rules-as-data`
- **Persona:** International Payments Engineer
- **So that:** routing rules for all 12 corridors can change without a deployment window, which makes it possible to move NZD/PHP onto FastPay quickly and keep M1 under target.
- **ACs:**
  1. Given the 12 corridors, when a routing rule is changed in the engine, then the change takes effect without a code deployment.
  2. Given an invalid routing rule, when it is submitted, then it is rejected with a validation error and the previous rule stays active.
  3. Given the existing static configuration for each corridor, when the engine loads the equivalent rules, then routing decisions match the static configuration for all 12 corridors (parity test).
- **Out of scope:** Changing the rules for NZD/INR or NZD/VND beyond parity; FX rate logic.
- **Dependencies:** S1.1.
- **Architecture Constraints:** Unverified.
- **NFR:** Rule change must take effect within a time the operator agrees at DoR. Not defined in discovery. Flagged in the NFR profile.

---

### Epic E2: FastPay NZD/PHP integration

#### S2.1: `fastpay-idempotency-spec-review` (spike)
- **Persona:** International Payments Engineer
- **So that:** the retry behaviour of the NZD/PHP integration is designed against confirmed FastPay behaviour, which protects M1 from duplicate payments and failed settlements.
- **Time-box:** Week 2 spec review (per discovery).
- **ACs:**
  1. Given the FastPay API documentation, when reviewed, then the review records whether idempotent payment submission is supported, with the exact reference.
  2. Given idempotency is not supported, when the review concludes, then a compensating control is documented and approved before S2.2 starts.
  3. Given idempotency is supported, when the review concludes, then the idempotency key scheme is recorded for S2.2.
- **Out of scope:** Implementing the integration.
- **Dependencies:** Access to FastPay API documentation. Access not confirmed.
- **Architecture Constraints:** FastPay scheme membership rules, clause 7.3.
- **NFR:** None.

#### S2.2: `fastpay-idempotent-payment-submission`
- **Persona:** International Payments Engineer
- **So that:** NZD/PHP payments settle same-day through FastPay without duplicates, which moves M1 toward the p95 under 4 business hours target.
- **ACs:**
  1. Given an NZD/PHP payment with idempotency key K, when a submission times out and is retried, then FastPay processes the payment once and the bank receives the same reference both times. **DEFERRED:** requires a FastPay test endpoint and confirmed idempotency (S2.1). Reinstate when a FastPay test endpoint is available in the delivery context and S2.1 confirms idempotency.
  2. Given FastPay accepts a payment, when the response is received, then the payment status is set to submitted-to-FastPay and the FastPay reference is stored.
  3. Given the FastPay endpoint is unreachable, when a submission is attempted, then no duplicate payment is created and a fallback trigger is raised to S3.1.
- **Out of scope:** Settlement reconciliation (S2.3), exception mapping (S2.4), production enablement (gated by S2.5).
- **Dependencies:** S2.1, S1.2, S1.1.
- **Architecture Constraints:** FastPay scheme membership rules, clause 7.3: this story must not enable live volume routing. Live routing is controlled by S2.5. Guardrails unverified.
- **NFR:** Supports the 4-business-hour p95 settlement target (constraint 1).

#### S2.3: `fastpay-settlement-reconciliation`
- **Persona:** FX Operations Analyst
- **So that:** every NZD/PHP FastPay settlement is matched to a bank payment record and the settlement timestamp is available for M1 measurement.
- **ACs:**
  1. Given a FastPay settlement file, when reconciliation runs, then each settled NZD/PHP payment is matched to its bank record.
  2. Given an unmatched item, when reconciliation completes, then it is raised to the FX Operations queue with the payment ID and FastPay reference.
  3. Given a matched settled payment, when reconciliation completes, then the settlement completion timestamp is stored so that M1 can be measured. **DEFERRED:** requires real settlement files. Reinstate when a FastPay test or production settlement file is available.
- **Out of scope:** Settlement disputes, correspondent-path reconciliation.
- **Dependencies:** S2.2.
- **Architecture Constraints:** FastPay scheme membership rules, clause 7.3. Guardrails unverified.
- **NFR:** Reconciliation must complete within the agreed daily window (window not defined in discovery).

#### S2.4: `fastpay-exception-handling`
- **Persona:** International Payments Engineer
- **So that:** FastPay rejections and timeouts are handled consistently, which keeps NZD/PHP payment failures low and protects M1 and M2.
- **ACs:**
  1. Given a FastPay rejection code, when received, then it is mapped to a defined bank action (retry, reject to customer, or route to fallback).
  2. Given a FastPay timeout, when it occurs, then the payment is marked as unknown status and is not resubmitted unless the idempotency key is confirmed (S2.1).
  3. Given any exception, when it occurs, then it is logged with the payment ID, corridor, and FastPay response code.
- **Out of scope:** Changing customer-facing error messages (portal team).
- **Dependencies:** S2.2, S2.1.
- **Architecture Constraints:** FastPay scheme membership rules, clause 7.3. Discovery constraint on certification covers exception handling. Guardrails unverified.
- **NFR:** None beyond the logging requirement.

#### S2.5: `fastpay-certification-gate` (process gate)
- **Persona:** International Payments Engineer
- **So that:** the bank complies with clause 7.3 and no live NZD/PHP volume routes through FastPay before FastPay's technical assurance team has certified the integration.
- **Note:** This is a process gate. Its evidence is a FastPay certification outcome, not code.
- **ACs:**
  1. Given the certification application is submitted, when FastPay's assessment runs, then the application reference and assessment status are recorded in the feature artefacts.
  2. Given certification has not passed, when the live-routing flag for NZD/PHP is checked, then live FastPay routing is disabled and the flag cannot be enabled without evidence.
  3. Given certification has passed, when the outcome is recorded, then the certificate reference is stored and the live-routing flag can be enabled by an authorised operator.
- **Out of scope:** The certification assessment itself, which FastPay conducts.
- **Dependencies:** S2.2, S2.3, S2.4 must be substantially complete before FastPay assessment starts.
- **Architecture Constraints:** Clause 7.3, scheme membership rules. Human sign-off required before DoR because this is a named contractual clause.
- **NFR:** Certification cycle is 4–8 weeks from application. The application status is not stated in the discovery. See Risks.

---

### Epic E3: Automatic fallback routing

#### S3.1: `automatic-correspondent-fallback`
- **Persona:** SME Business Owner
- **So that:** NZD/PHP payments still settle through the correspondent when FastPay is unavailable, so SME payment volume (M2) is not lost during a FastPay outage.
- **Scope note:** Automatic reversion to FastPay after recovery (AC2) is not stated in the discovery. It is necessary for the fallback to be operable. **Recorded as a scope note.** Recommended action: add it to MVP scope, which is option 1 of the scope guard. Decision taken without operator reply: add to MVP scope.
- **ACs:**
  1. Given FastPay availability failure is detected, when a NZD/PHP payment is submitted, then it routes to the correspondent within 30 seconds of the failure. Detection threshold for "failure" must be defined at DoR. **Constraint 2.**
  2. Given fallback is active, when FastPay health recovers, then new NZD/PHP payments route back to FastPay without manual action. **Scope note.**
  3. Given a payment is in flight during failover, when the failover occurs, then the payment is neither lost nor duplicated.
- **Out of scope:** Fallback for other corridors (not in MVP).
- **Dependencies:** S2.2, S1.2.
- **Architecture Constraints:** Clause 7.3 (fallback must not enable live FastPay routing before certification). Constraint 2: 30-second activation. Guardrails unverified.
- **NFR:** 30-second activation (constraint 2).

#### S3.2: `fallback-production-activation-verification`
- **Persona:** International Payments Engineer
- **So that:** the discovery success indicator "fallback activation verified in production" is evidenced, which supports the zero-failure claim for NZD/PHP.
- **ACs:**
  1. Given production FastPay connectivity and a controlled outage window, when a FastPay outage is simulated, then fallback activates within 30 seconds and the timing is recorded. **DEFERRED:** requires production FastPay connectivity, which depends on the DMZ network capacity assessment and certification (S2.5). Reinstate when both are complete.
  2. Given the simulated outage, when the test completes, then no NZD/PHP payment fails due to the outage.
  3. Given the test completes, when results are recorded, then the evidence is stored with the feature artefacts.
- **Out of scope:** Customer communication during outages.
- **Dependencies:** S3.1, S2.5.
- **Architecture Constraints:** Clause 7.3. Guardrails unverified.
- **NFR:** 30-second activation.

---

### Epic E4: In-flight status tracking

#### S4.2: `fastpay-payment-status-events`
- **Persona:** FX Operations Analyst
- **So that:** the current status of each in-flight NZD/PHP payment is kept up to date from FastPay, so the corridor view (S4.1) is accurate and M1 can be monitored.
- **ACs:**
  1. Given a FastPay status callback, when received, then the payment status is updated in the bank's store.
  2. Given duplicate callbacks, when received, then they are processed idempotently with no duplicate state change.
  3. Given no callback arrives within the agreed window, when the window expires, then the payment is flagged for reconciliation (S2.3). **DEFERRED:** requires FastPay callback behaviour, confirmed in production or sandbox. Reinstate when a FastPay test endpoint is available.
- **Out of scope:** Customer notifications.
- **Dependencies:** S2.2, S2.4.
- **Architecture Constraints:** Clause 7.3. Guardrails unverified.
- **NFR:** Callback window to be defined at DoR.

#### S4.1: `corridor-inflight-status-view`
- **Persona:** FX Operations Analyst
- **So that:** I can see the status of every in-flight payment per corridor in near real time, which lets me monitor NZD/PHP settlement latency (M1) and act on delays.
- **Note:** The 60-second refresh interval below is my proposal. It is not in the discovery and must be confirmed at DoR.
- **ACs:**
  1. Given in-flight NZD/PHP payments, when the FX Operations Analyst opens the corridor view, then each payment's current status and last update time are displayed.
  2. Given a payment status changes, when the change is recorded, then the view reflects it within 60 seconds (proposed).
  3. Given the view covers all 12 corridors, when it loads, then per-corridor counts of in-flight payments by status are shown.
- **Out of scope:** Merchant portal visibility (portal team owns this). Changing FX rates.
- **Dependencies:** S1.1 (for the status source). S4.2 is needed for FastPay payments.
- **Architecture Constraints:** Unverified. Discovery note: the portal team owns the merchant-facing UI, so this view must be internal only.
- **NFR:** 60-second refresh (proposed, unconfirmed).

---

## Step 4a: Regulated constraint propagation

**Regulated constraint identified:** Clause 7.3, FastPay scheme membership rules. This is a process gate requiring third-party assessment. It sits in the discovery Background section, not the Constraints section. **Recommended discovery fix:** add it as constraint C3 in the discovery artefact. This run applied Step 4a anyway, because the gate is clearly regulated.

**Trigger table (confirmed by agent, operator reply not available):**

| Constraint | Triggering stories | Rationale |
|---|---|---|
| Clause 7.3 (FastPay certification) | S2.2, S2.3, S2.4, S3.1, S3.2, S4.2 | Each implements or modifies the FastPay gateway integration |
| Clause 7.3 | S2.5 | The gate itself |
| Clause 7.3 | Not triggered: S1.1, S1.2, S1.3, S2.1, S4.1 | No live FastPay routing or integration change. S4.1 is an internal view only. |

**Gap check:** Every triggering story has the clause 7.3 constraint in its Architecture Constraints field. **No gaps found** in the stories written above.

**Exclusions logged:** S1.1, S1.2, S1.3, S2.1, S4.1 do not trigger the gate. Recorded for operator confirmation.

✅ **Regulated constraint propagation check complete.** Constraints checked: 1. Stories updated: 0 (already compliant). Trigger exclusions logged: 5.

---

## Step 5: Benefit coverage matrix

| Metric | Target | Stories that move it |
|---|---|---|
| M1: NZD/PHP settlement latency | p95 < 4 business hours | S1.3, S1.1, S1.2, S2.2, S2.3, S2.4, S4.2, S4.1 |
| M2: SME international payment volume | +10% within 90 days | S2.5, S3.1, S3.2 |

**No orphaned metrics. No unlinked stories.** Every story has a metric in its "So that" except the two spikes, which are linked through their dependencies.

⚠️ **METRIC GAP: Discovery success indicator "zero NZD/PHP payment failures due to FastPay outage" has no metric in the benefit-metric artefact.**

**Decision (option 1, taken without operator reply):** Covered by S3.1 and S3.2. **Recommended action:** add metric M3 ("NZD/PHP payment failures attributable to FastPay outage", target zero, measured via fallback activation logs) to the benefit-metric artefact. Until it is added, the metric has no formal target.

---

## Step 6: Scope accumulator

- MVP scope items in discovery: **4**
- Stories written: **12** (2 spikes, 1 process gate, 9 standard stories)
- Coverage: **4 of 4 MVP items covered**
- Scope additions approved via scope note: **1** (S3.1 AC2, automatic reversion to FastPay)
- Stories not traceable to an MVP item: **0**. The 2 spikes trace to the discovery assumptions.
- Stories explicitly deferred to post-MVP: **0**. NZD/INR and NZD/VND were out of scope from the start.

Scope ratio: 12 stories / 4 MVP items = **3.0**. This is above the 1.5 threshold. The ratio is driven by decomposition granularity, not scope expansion. Every story traces to an MVP item or a discovery assumption.

**Decision (option 3, "correct — ratio is misleading"):** No scope drift. The ratio reflects that MVP items 1 and 3 each require several stories. Recorded in decisions.

✅ **Scope check passed.** 12 stories covering 4 MVP items. One scope addition (S3.1 AC2), recorded above.

---

## Step 7: NFR profile

**NFR profile: Cross-Border Payment Corridor Expansion (NZD/PHP)**

- **Performance targets:** NZD/PHP settlement p95 under 4 business hours (constraint 1). Fallback activation within 30 seconds (constraint 2). Status view refresh of 60 seconds (proposed, unconfirmed).
- **Security requirements:** **Not defined in discovery.** Must be confirmed. Payment data is in scope, so the expected baseline is access control on the routing engine and status views, and encryption of FastPay traffic. This is a gap.
- **Data classification:** **Proposed: Confidential.** Payment data. Operator to confirm.
- **Data residency:** **Not defined.** Operator to confirm, particularly for FastPay settlement data and data processed for NZD/PHP.
- **Availability SLA:** Implied by the 30-second fallback. No formal availability target is stated.
- **Compliance frameworks:** FastPay scheme membership rules, clause 7.3 (contractual, process gate). This is a named clause, so **human sign-off is required before DoR.**

**Status: Active. Requires human confirmation of security requirements, data classification, data residency, and the availability SLA before DoR.**

Saved to: `artefacts/cross-border-payment-corridor-expansion/nfr-profile.md`, pending write access.

---

## Quality checks

- ✅ Every epic records its slicing strategy (walking skeleton)
- ✅ Every story's "So that" connects to a named metric (or the spike's dependency chain)
- ✅ Every story has a non-"N/A" out-of-scope section
- ✅ Every story has at least 3 ACs in Given/When/Then format
- ✅ Regulated constraint propagation checked per story (Step 4a)
- ✅ Benefit coverage matrix complete. One metric gap surfaced (M3).
- ✅ Scope accumulator run. Ratio reviewed. No drift.
- ✅ NFR profile generated. Four fields need human confirmation.
- ⚠️ Architecture guardrails not verified (file not readable)
- ⚠️ Domain tags not checked (standards index not readable)

---

## Canvas markers

**Program Design (csd-s3), feature-level, one per session:**

Component names below are provisional. I could not verify them against the repository.

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[Payment orchestration layer] --> RE[Corridor routing engine]\n    RE -->|NZD/PHP, FastPay healthy| FP[FastPay gateway adapter]\n    RE -->|other corridors or fallback| CORR[Correspondent adapter]\n    FP -->|unavailable beyond threshold| CORR\n    FP --> RECON[Settlement reconciliation]\n    FP --> EVT[FastPay status events]\n    EVT --> STATUS[In-flight status store]\n    RE --> STATUS\n    STATUS --> VIEW[FX ops corridor view]"}}---
```

**Data Model (csd-s4):** Not emitted. The discovery describes no schema, and I could not check the real migration files. Emitting a data-model marker with guessed table names would break the rule that entity names must match real migrations. Add it once schema work is scoped.

---

## Decisions to log (decisions.md, not writable in this run)

| Type | Decision |
|---|---|
| DESIGN | Slicing strategy: walking skeleton (auto-selected, recommended option) |
| SCOPE | S3.1 AC2 (automatic reversion to FastPay) added as a scope note; recommended addition to MVP |
| SCOPE | Platform-availability deferrals: S2.2 (AC1), S2.3 (AC3), S3.2 (AC1), S4.2 (AC3) deferred until FastPay test/production endpoints and DMZ connectivity are confirmed |
| SCOPE | S4.1 60-second refresh interval is proposed, not discovery-sourced |
| SCOPE | Discovery gap: clause 7.3 certification gate missing from Constraints section. Recommend adding as C3. |
| RISK-ACCEPT | Metric gap: success indicator "zero outage-caused failures" has no metric. Recommend adding M3. |
| SCOPE | Trigger-table exclusions: S1.1, S1.2, S1.3, S2.1, S4.1 do not trigger clause 7.3 |

---

## Risks

1. **Certification lead time (critical).** Certification takes 4–8 weeks from application, and clause 7.3 blocks any live routing until it passes. Discovery was approved on 2026-04-12, and today is 2026-12-30. **The status of the FastPay application is not stated.** If it has not been submitted, the critical path is at least 4–8 weeks from submission, and the NZD/PHP go-live date and M1/M2 measurement windows will slip. **Confirm the application status before anything else.**
2. **Unconfirmed idempotency.** S2.2 and S2.4 depend on it. S2.1 is the mitigation, so it should run first.
3. **Network connectivity.** The DMZ-to-FastPay path depends on a capacity assessment that is still pending. It blocks S3.2 and all live testing.
4. **Missing security and data classification.** These must be defined before DoR, particularly for payment data.

---

## Completion output

> **Definition complete (content generated; persistence not performed)**
>
> **Epics:** 4 (E1–E4)
> **Stories:** 12 (2 spikes, 1 process gate, 9 standard)
> **Slicing strategy:** walking-skeleton
> **Scope check:** ✅ Clean, with 1 scope note (S3.1 AC2) pending confirmation
> **NFR profile:** ⚠️ Saved content only. Security, data classification, residency, and availability SLA require confirmation.
> **Metric gap:** ⚠️ Zero-outage-failure indicator has no metric (recommend M3)

**Pipeline state:** ❌ **Not updated.** I have no write access in this run. `.github/pipeline-state.json` must be updated by a run with file access. The state update should set the feature to `stage: "definition"`, `health: "green"` (or `"amber"` given the certification risk), `slicingStrategy: "walking-skeleton"`, and populate `epics[]` with the stories listed above. Stories go inside `epic.stories[]`.

**Timing record:** ❌ **Not appended.** Requires a `appendTimingRecord` call with `skill: "definition"`, `stage: "definition"`, `storySlug: null`, and the start time captured at the beginning of this run. That call needs file access.

**Learnings exit (D3):** Skipped (non-interactive run). Suggested learning for `workspace/learnings.md`: *the FastPay certification gate is a contractual process constraint that sits in the Background section and is easy to miss in the Constraints section; check Background for process gates during discovery review.*

**Estimate (E2):** Skipped (non-interactive run). Run /estimate after files are persisted and the certification application status is confirmed.

**Next step:** Run /review on the stories once the artefacts are saved and the risks above are addressed.