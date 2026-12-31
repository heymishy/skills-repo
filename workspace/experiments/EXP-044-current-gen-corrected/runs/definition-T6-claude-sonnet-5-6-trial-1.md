# Definition: Real-Time Payment Limits Upgrade

> ⚠️ **Do not raise any RTP limit until RBNZ settlement reporting covers the RTP channel.**
> The discovery lists "Reporting changes" as out of scope, but its Background says reporting must change **before** the new limit goes live. Any RTP payment above $5,000 would need individual reporting, and the current daily report excludes RTP.
>
> I kept the reporting build out of scope, treated the obligation as a regulated constraint (C4), and added a go-live gate story (S2).

## Choices made (non-interactive run)

| Decision | Choice | Reason |
|---|---|---|
| Scope | All 5 MVP items | No narrower focus requested |
| Slicing strategy | **4, Risk-first** | Regulatory exposure and payment-path performance should be settled first |
| Epic structure | One epic | Only 5 stories |
| Go-live gate not in MVP | **Option 1, add to MVP** | Without it, configuration alone could breach the reporting obligation |

**Inputs and limits**
- The benefit-metric artefact is assumed approved but was not supplied. The metric names below (M1–M3) are inferred from the discovery, and targets need to be copied from the real artefact.
- I could not read reference materials, `architecture-guardrails.md`, the standards index or the codebase. No guardrail check was done and no domain tags were set.

| ID | Inferred metric | Baseline |
|---|---|---|
| M1 | RTP attempts failing at the limit | 12% |
| M2 | Abandonment after a limit failure | 60% |
| M3 | Limit-related reconciliation effort | 4 hours/week |

---

## Epic: `epics/safe-tiered-rtp-limits.md`

**Title:** Safe, configurable tiered RTP limits
**Slicing strategy:** Risk-first
**Guardrails:** Not available to this run

**Goal:** SME customers can make larger single real-time payments, with no limit above $5,000 taking effect before its approvals are in place.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design (logical components)","content":{"mermaid":"flowchart LR\n    UI[Admin limit UI] --> CFG[Tier limit configuration]\n    GATE[Go-live gate] --> RES[Effective limit resolver]\n    FLAG[Per-tier revert flag] --> RES\n    CFG --> RES\n    PIPE[Payment routing engine] --> RES\n    PIPE --> MSG[Customer limit error message]\n    RES --> MSG"}}---

**Out of scope:** fraud detection rule changes; building the RBNZ reporting changes.

**Stories, in order:** S1, S2, S3, S4, S5

**Effective limit rule (used by all stories):**
- The limit is $5,000 if the tier's revert flag is on, or its go-live approvals are incomplete.
- Otherwise it is the tier's configured limit.

**Constraints on every story**
- **C4 (regulated):** No RTP payment above $5,000 may be accepted until the RTP channel is included in the daily RBNZ settlement report.
- **C5 (approval gate):** The SME premium limit must not exceed $5,000 without risk team approval. The discovery says approval "may be required", so I have assumed it is until the risk team says otherwise.

---

## Stories

### S1: `enforce-tier-limit`: Enforce the effective limit per customer tier
**As an** SME Business Owner, **I want** my payment checked against my tier's limit, **so that** I can pay a supplier in one transaction (M1, M2, M3).

**Acceptance criteria**
1. **Given** an SME standard customer with approvals complete, a $20,000 configured limit and the flag off, **when** they submit $20,000, **then** it is accepted. A submission of $20,000.01 is rejected.
2. **Given** the same conditions for SME premium with a $50,000 limit, **when** they submit $50,000, **then** it is accepted. A submission of $50,000.01 is rejected.
3. **Given** no approval record, or a gate or configuration value that cannot be read, **when** a payment of $5,000.01 is submitted, **then** it is rejected.
4. **Given** a customer in neither SME tier, **when** they submit $5,000.01, **then** it is rejected.
5. **Given** the agreed peak load profile, **when** payments are processed with the new limit check, **then** every RTP transaction completes within 3 seconds.

**Out of scope:** daily or cumulative limits; fraud rules; limits for non-SME tiers.
**Architecture constraints:** C1 (3-second SLA), C2 (no deployment to change limits), C4, C5.
**NFRs:** 3-second processing; fail to $5,000.
**Dependencies:** `[External: peak load profile, to be agreed]`
**Complexity:** 3

### S2: `gate-higher-limits`: Block higher limits until approvals are recorded
**As a** Payments Operations Engineer, **I want** higher limits held at $5,000 until required approvals are recorded, **so that** the M1 and M2 improvement can be released without creating unreported payments.

> ⚠️ **Scope note:** This was not in the discovery MVP. It is added because the Background makes reporting a precondition of go-live.

**Acceptance criteria**
1. **Given** no reporting-readiness approval, **when** a tier is configured above $5,000, **then** its effective limit is shown and enforced as $5,000.
2. **Given** reporting readiness is approved but risk approval is not, **when** both tiers are configured above $5,000, **then** standard uses its configured limit and premium stays at $5,000.
3. **Given** an authorised user records an approval, **when** the record is viewed, **then** it shows the approver, time, evidence reference and affected tier.
4. **Given** a user without approval permission, **when** they try to record or withdraw an approval, **then** the action is refused.
5. **Given** an approval is withdrawn, **when** the next payment above $5,000 is submitted for an affected tier, **then** it is rejected.

**Out of scope:** building or automatically verifying the RBNZ report; performing the risk assessment.
**Architecture constraints:** C1, C4, C5. The gate defaults to closed, and deploying the code must not raise any limit.
**NFRs:** restricted approval permission; audit record.
**Dependencies:** S1. `[External: RTP settlement reporting change, owner and date not stated]` `[External: risk team approval]`
**Complexity:** 2

### S3: `revert-tier-limit`: Revert a tier to $5,000 by feature flag
**As a** Payments Operations Engineer, **I want** to revert one tier to $5,000 without a deployment, **so that** higher limits can be released to improve M1 and M2 with a way to stop them quickly.

**Acceptance criteria**
1. **Given** a tier with an effective limit above $5,000, **when** its revert flag is turned on, **then** new payments above $5,000 are rejected without a deployment or restart.
2. **Given** the standard tier flag is on, **when** an approved premium customer pays within their configured limit, **then** the payment is accepted.
3. **Given** the flag is turned off, **when** approvals are complete, **then** the configured limit applies again. With incomplete approvals the limit stays at $5,000.
4. **Given** any flag change, **when** the audit record is viewed, **then** it shows the user, time, tier and new state.

**Out of scope:** recalling payments already accepted; automatic triggering of the flag.
**Architecture constraints:** C1, C3, C4, C5.
**NFRs:** restricted access; audit record. A maximum propagation time needs to be agreed.
**Dependencies:** S1, S2.
**Complexity:** 2

### S4: `configure-tier-limits`: Configure tier limits in the admin UI
**As a** Payments Operations Engineer, **I want** to change each tier's limit in the admin UI, **so that** limits can be tuned to reduce failures and splitting (M1, M3) without a release.

**Acceptance criteria**
1. **Given** an authorised user, **when** they save a new limit for a tier, **then** the UI shows the configured and effective limits, and the other tier is unchanged.
2. **Given** a saved change and complete approvals, **when** the next payment is submitted, **then** the new limit applies without a deployment or restart.
3. **Given** a blank, non-numeric or negative value, or one above the tier's MVP maximum ($20,000 standard, $50,000 premium), **when** saved, **then** it is rejected with a validation message.
4. **Given** a user without permission, **when** they attempt a change, **then** it is refused.
5. **Given** a saved change, **when** the audit record is viewed, **then** it shows the user, time, old value and new value.

**Out of scope:** creating tiers; per-customer overrides; bulk or scheduled changes.
**Architecture constraints:** C1, C2, C4, C5. Validation is server-side.
**NFRs:** restricted access; audit record.
**Dependencies:** S1, S2.
**Complexity:** 2

The maximums in AC3 are my assumption, since the discovery gives these values but does not say they are ceilings.

### S5: `limit-error-message`: Show the correct limit in rejection messages
**As an** SME Business Owner, **I want** a rejection to state my current limit, **so that** I know what I can send and am less likely to abandon the payment (M2).

**Acceptance criteria**
1. **Given** a payment above my effective limit, **when** it is rejected, **then** the message states that limit.
2. **Given** my tier is reverted or not yet approved, **when** a payment above $5,000 is rejected, **then** the message states $5,000.
3. **Given** the configured limit has changed, **when** the next rejection occurs, **then** the message shows the new effective limit without a deployment.

**Out of scope:** suggesting payment splitting or alternative channels; wider payment screen redesign.
**Architecture constraints:** C1, C4, C5. The message and enforcement use the same effective limit.
**NFRs:** no internal approval or flag details are exposed to customers.
**Dependencies:** S1, S2.
**Complexity:** 1

---

## Checks

**Regulated constraint propagation (Step 4a):** C4 and C5 were checked story by story. All of S1–S5 require implementation code affecting the limit path, so all five carry both. No exclusions. C4 was found in Background rather than Constraints, so it should be added to Constraints.

**Metric coverage**

| Metric | Stories |
|---|---|
| M1 | S1, S2, S3, S4 |
| M2 | S1, S2, S3, S5 |
| M3 | S1, S4 |

S2 and S3 are safety enablers. They do not improve a metric on their own. No metric is without a story.

**Scope accumulator**

| MVP item | Stories |
|---|---|
| 1. Per-tier limits | S1, S4 |
| 2. Admin UI | S4 |
| 3. Revert flag | S3 |
| 4. Real-time enforcement | S1 |
| 5. Error message | S5 |

All 5 items are covered by 5 stories (ratio 1.0), with one addition (S2). No unexplained scope drift.

## `nfr-profile.md`

| Area | Requirement |
|---|---|
| Performance | All RTP transactions within 3 seconds (Board policy) |
| Security | Proposed: role-based permission for limits, flags and approvals; audit trail; server-side validation |
| Data classification | Confidential (assumed) |
| Data residency | Not stated |
| Availability SLA | Not defined |
| Compliance | ESAS settlement agreement and Reserve Bank of New Zealand Act 2021, as described in the discovery |

**Human sign-off is required before DoR.** The discovery names no specific clause, so compliance should confirm the clause and the reporting threshold.

## Proposed `decisions.md` entries
- **SCOPE:** Add S2 to MVP. Suggested discovery wording: "Go-live gate holding tier limits at $5,000 until required approvals are recorded."
- **SCOPE:** The reporting build stays separate and is a hard go-live dependency.
- **ASSUMPTION:** Premium requires risk approval; MVP limits are configuration ceilings.
- **REGULATED:** C4 and C5 apply to S1–S5.

## Needs an answer (Marcus Webb / Lisa Park)
1. Who owns the RTP reporting change, and when will it be delivered? Without it, **neither tier can go live above $5,000**, even with all five stories complete.
2. Does the risk team also need to approve the $20,000 standard tier? The fraud system is unvalidated for higher volumes, but the discovery only mentions premium.

## Not done
- **Files and state:** nothing was written. `pipeline-state.json`, the timing record, the capture log and the metric matrix are **not updated**. When saving, set the feature to `stage: "definition"`, `slicingStrategy: "risk-first"`, `guardrails: []`. I would set health to amber rather than the default green until question 1 is answered.
- **Data model diagram:** omitted because it must use real table and column names, and I had no migration files. Limits, flags, approvals and audit records will need a reuse check against existing entities.
- **Learnings and estimate:** both skipped. A learning worth recording is: "Check Background sections for go-live preconditions that conflict with Out of Scope."

**Definition drafted:** 1 epic, 5 stories. The next step is `/review`.