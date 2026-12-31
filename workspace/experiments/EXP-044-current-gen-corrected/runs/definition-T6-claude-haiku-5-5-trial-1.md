# /definition: Real-Time Payment Limits Upgrade

**Run notes:** This session has no file-write tool, so I can't save the artefacts or update `.github/pipeline-state.json`, and the timing record isn't appended. Everything below is ready to save to the paths shown. I also didn't have the benefit-metric artefact or `architecture-guardrails.md`. I've used the discovery's stated baselines as metric names and assumed the benefit-metric artefact passed its entry check, as you instructed. Reconcile the metric IDs against that artefact before saving.

## Entry check and context

- **Discovery loaded:** Real-Time Payment Limits Upgrade, status Approved (2026-05-05)
- **MVP scope items:** 5
- **Benefit metrics (from discovery baselines):** M1 limit-failure rate (12%), M2 abandonment after limit failure (60%), M3 limit-related reconciliation effort (4 h/week)
- **Personas:** SME Business Owner, Payments Operations Engineer
- **Architecture guardrails:** not found, so no guardrail check was run. Recorded as absent.

## Decisions taken (non-interactive)

**1. Slicing strategy: `risk-first`.** I chose this over the recommended-by-default options because the three highest-uncertainty items are the feature flag rollback (C3), the unvalidated fraud posture for SME premium, and the RBNZ reporting dependency. These come first.

**2. Scope conflict: RBNZ settlement reporting.** The discovery's Background says reporting "must change before the new limit goes live", but Out of Scope lists "Reporting changes (tracked separately)". This is a contradiction. Writing S4.1 is necessary, so the scope guard applies.
- **Recommended option taken: Option 1, add to MVP scope and update the discovery artefact.** S4.1 is written as a hard go-live blocker. Marcus Webb and Lisa Park must confirm this, because the discovery is approved and they signed it off with reporting excluded.

**3. Fraud risk: SME premium is gated.** The ASSUMPTION says risk approval may be required for SME premium. I took the conservative option and wrote S1.4, so the premium limit stays at $5,000 until a risk approval reference is recorded.

**4. Metric reconciliation.** The discovery doesn't name target values, so every "So that" clause uses the baselines above as provisional metric names.

---

## Epic structure

| Epic | Title | Stories | Rationale |
|---|---|---|---|
| E1 | Core limit enforcement | S1.1, S1.2, S1.3, S1.4 | Enforcement, rollback, SLA, and the premium gate form one cohesive pipeline change |
| E2 | Limit administration | S2.1, S2.2 | Admin configuration and audit (C2) |
| E3 | Customer messaging | S3.1 | Customer-facing error update (MVP 5) |
| E4 | Settlement reporting (go-live gate) | S4.1 | Regulated obligation, isolated so it can be tracked as a blocker |

Save to `artefacts/real-time-payment-limits/epics/`: `core-limit-enforcement.md`, `limit-administration.md`, `customer-messaging.md`, `settlement-reporting-gate.md`.

---

## Stories

Save to `artefacts/real-time-payment-limits/stories/`.

### S1.1: Per-tier feature flag reverts to legacy $5,000 limit
- **Epic:** E1 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want to disable the per-tier limit with a feature flag, so that I can revert a tier to $5,000 without a deployment.
- **Metric:** M1 (limits can be reverted within minutes if failure or fraud rates rise)
- **ACs:**
  1. Given the tier flag is ON for SME standard with a $20,000 limit, When a $12,000 payment is submitted, Then it is accepted.
  2. Given the flag is OFF for SME standard, When a $12,000 payment is submitted, Then it is rejected with the legacy $5,000 limit message and no deployment is needed.
  3. Given the flag is toggled, When the change is saved, Then it applies to new payments within 60 seconds, and payments already accepted are unaffected.
- **Out of scope:** Flag management UI (see S2.1); per-customer overrides; automated flag triggers.
- **Dependencies:** None.
- **Architecture constraints:** C3 (reversible without deployment, per tier).

### S1.2: Enforce per-tier RTP limit in the payment pipeline
- **Epic:** E1 | **Persona:** SME Business Owner
- **Story:** As an SME Business Owner, I want a supplier payment up to my tier limit to go through in one real-time transaction, so that I don't have to split it and risk reconciliation failures.
- **Metric:** M1 (failure rate at limit), M2 (abandonment)
- **ACs:**
  1. Given an SME standard customer, When they submit $20,000, Then the payment is accepted; When they submit $20,001, Then it is rejected.
  2. Given an SME premium customer and the S1.4 gate is open, When they submit $50,000, Then it is accepted; When they submit $50,001, Then it is rejected.
  3. Given a payment is rejected for limit, When rejection occurs, Then no settlement record is created and no funds move.
- **Out of scope:** Fraud rule changes (separate discovery); split-payment logic; settlement reporting (S4.1).
- **Dependencies:** S1.1 (flag), S2.1 (limit configuration source, or environment variable per C2).
- **Architecture constraints:** C1 (3-second routing SLA), C2 (configurable per tier without deployment), RBNZ reporting threshold (see S4.1).

### S1.3: Limit check stays within the 3-second routing SLA
- **Epic:** E1 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want the limit check to stay inside the routing SLA, so that the bank meets its Board policy under the higher limits.
- **Metric:** M1
- **ACs:**
  1. Given a payment within limit, When it is processed, Then routing completes within 3 seconds at p99 (p99 is an assumption; confirm with the Board policy owner).
  2. Given a payment over limit, When it is rejected, Then the rejection response returns within 3 seconds.
  3. Given the limit configuration cannot be read, When a payment arrives, Then it is rejected with a retryable error within 3 seconds (fail closed).
- **Out of scope:** Routing engine optimisation beyond the limit check.
- **Dependencies:** S1.2.
- **Architecture constraints:** C1.

### S1.4: SME premium limit gated on recorded risk approval
- **Epic:** E1 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want the SME premium limit to be enabled only after risk approval is recorded, so that unvalidated fraud exposure isn't opened.
- **Metric:** M1 (premium limit goes live only once risk approval is in place)
- **ACs:**
  1. Given no risk approval record exists, When someone tries to enable the SME premium flag, Then the system refuses and the premium limit stays at $5,000.
  2. Given a risk approval record with a reference and date exists, When the SME premium flag is enabled, Then the $50,000 limit applies.
  3. Given the premium flag is OFF, When a $6,000 premium payment is submitted, Then it is rejected with the legacy $5,000 limit message.
- **Out of scope:** Fraud rule changes; the risk approval process itself.
- **Dependencies:** S1.1.
- **Architecture constraints:** C3. Scope note: derived from the ASSUMPTION, not explicit MVP scope. Surfaced below.

### S2.1: Admin UI sets per-tier limits without a deployment
- **Epic:** E2 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want to set each tier's limit in an admin UI, so that limit changes don't wait for a release.
- **Metric:** M3 (fewer release-cycle delays on limit changes)
- **ACs:**
  1. Given I am a Payments Operations user, When I set the SME standard limit to $25,000 and save, Then the new limit applies to new payments within 60 seconds, with no deployment.
  2. Given I enter zero, a negative, non-numeric value, or a value above the tier ceiling set by risk, When I save, Then the change is rejected with a specific validation message.
  3. Given I do not hold the Payments Operations role, When I open the limits page, Then I cannot view or change limits.
- **Out of scope:** Per-customer overrides; maker-checker approval workflow (post-MVP decision, see open items).
- **Dependencies:** S1.2 (consumes the configured limits).
- **Architecture constraints:** C2.

### S2.2: Audit trail for limit changes
- **Epic:** E2 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want every limit change recorded, so that changes can be traced during reconciliation and audit.
- **Metric:** M3
- **ACs:**
  1. Given a limit is changed, When the change is saved, Then the record includes user, tier, old value, new value, and timestamp.
  2. Given an audit record exists, When anyone attempts to edit or delete it through the UI, Then the action is not available.
  3. Given I filter the audit log by tier, When I view it, Then only that tier's changes appear.
- **Out of scope:** Audit reporting to external parties.
- **Dependencies:** S2.1.
- **Architecture constraints:** None beyond the RBNZ constraint if audit data is in the settlement path (confirm).

### S3.1: Customer error message shows the actual tier limit
- **Epic:** E3 | **Persona:** SME Business Owner
- **Story:** As an SME Business Owner, I want the error message to show my actual limit, so that I know what I can send in one payment rather than abandoning.
- **Metric:** M2 (abandonment after limit failure)
- **ACs:**
  1. Given an SME standard customer submits $22,000, When it is rejected, Then the message states a limit of $20,000.
  2. Given an SME premium customer submits $52,000 with the gate open, When it is rejected, Then the message states a limit of $50,000.
  3. Given a tier is reverted by S1.1, When a customer is rejected, Then the message shows $5,000, matching the enforced limit.
- **Out of scope:** Split-payment guidance or an alternative-payment flow (post-MVP).
- **Dependencies:** S1.2, S1.1.
- **Architecture constraints:** The displayed limit must come from the same configuration source as enforcement, so the two can't disagree.

### S4.1: RBNZ daily settlement report includes RTP payments above $5,000
- **Epic:** E4 | **Persona:** Payments Operations Engineer
- **Story:** As a Payments Operations Engineer, I want RTP payments above $5,000 reported individually to RBNZ, so that the bank meets its settlement reporting obligation before the new limit goes live.
- **Metric:** M3 (removes manual reconciliation of unreported RTP payments)
- **ACs:**
  1. Given a same-day RTP payment of $12,000 settles, When the daily settlement report is generated, Then the payment appears individually.
  2. Given RTP payments at or below $5,000, When the daily report is generated, Then the existing reporting rules apply unchanged.
  3. Given a UAT settlement cycle, When the RTP channel total in the report is compared with the ESAS settlement total, Then the variance is zero.
- **Out of scope:** Changes to reporting for non-RTP channels; the ESAS agreement itself.
- **Dependencies:** S1.2 (must exist before go-live). **Go-live blocker.**
- **Architecture constraints:** RBNZ Act 2021 and ESAS settlement agreement (regulated clause, see Step 4a below).
- **Scope note:** Explicitly out of scope in the discovery. Recommended option taken: add to MVP scope.

---

## Regulated constraint propagation (Step 4a)

**Regulated constraints:**
- RBNZ settlement reporting threshold (ESAS agreement; RBNZ Act 2021): process gate and retention rule

| Constraint | Triggering stories | Rationale |
|---|---|---|
| RBNZ reporting threshold | S1.2, S4.1 | S1.2 moves RTP payments into the reportable band. S4.1 implements the reporting change. |

**Gap check:** Both stories carry the RBNZ constraint in their Architecture constraints fields. No gaps. No exclusions logged.

---

## Benefit coverage matrix

| Metric | Stories that move it | Gap? |
|---|---|---|
| M1 limit-failure rate | S1.1, S1.2, S1.3, S1.4 | No |
| M2 abandonment after limit failure | S1.2, S3.1 | No |
| M3 limit reconciliation effort | S2.1, S2.2, S4.1 | No |

**Metric gap check:** The competitor parity rationale in the discovery is strategic, not a metric. If the benefit-metric artefact has a parity metric, it isn't covered directly beyond S1.2. Flag for confirmation.

**Story gap check:** Every story links to a metric. No orphans.

---

## Scope accumulator

- MVP scope items: 5
- Stories written: 8
- Coverage: 5 of 5 MVP items covered (MVP1: S1.2; MVP2: S2.1, S2.2; MVP3: S1.1; MVP4: S1.2, S1.3, S1.5 merged into S1.1 and S1.2; MVP5: S3.1)
- Scope additions: 2 (S1.4 premium gate, derived from the ASSUMPTION; S4.1 reporting, explicitly out of scope in the discovery)
- Scope ratio: 8 / 5 = 1.6

**⚠️ SCOPE DRIFT DETECTED.** The ratio exceeds 1.5 and the additions are not yet approved.

**Recommended option taken: 1. Intentional growth.** Update the discovery artefact to include the RBNZ reporting change as a go-live dependency, and record S1.4 as the explicit response to the fraud-validation assumption. Marcus Webb and Lisa Park must confirm this before the scope is treated as final.

---

## NFR profile

Save to `artefacts/real-time-payment-limits/nfr-profile.md`.

- **Performance:** Routing within 3 seconds (C1, Board policy). p99 is an assumption.
- **Security:** Not defined in the discovery. Limit changes must be authorised and audited (S2.1, S2.2).
- **Data classification:** Confidential (assumed; confirm)
- **Data residency:** Not defined. Confirm.
- **Availability SLA:** Not defined. Confirm.
- **Compliance frameworks:** RBNZ Act 2021; ESAS settlement agreement. **Named regulatory clauses. Human sign-off required before DoR.**

Status: Active. Reviewed at 2026-12-31.

---

## Program design

```
---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    FLAG[tier flag service]\n    CFG[limit configuration]\n    PIPE[payment pipeline limit check]\n    MSG[customer error message]\n    ADMIN[admin UI]\n    AUDIT[limit audit log]\n    RPT[RBNZ settlement report]\n    ADMIN --> CFG\n    ADMIN --> AUDIT\n    CFG --> PIPE\n    FLAG --> PIPE\n    PIPE --> MSG\n    PIPE --> RPT"}}---
```

Module names are planned, not confirmed against the repository. Reconcile them when the code is available.

---

## Open items for the operator

1. **Confirm the RBNZ scope change** (Marcus Webb, Lisa Park). This is a go-live blocker.
2. **Confirm the premium gate** (S1.4) and who signs the risk approval.
3. **Decide on maker-checker** for limit changes (S2.1). Currently post-MVP.
4. **Confirm p99 and the data classification** in the NFR profile.
5. **Reconcile metric IDs and targets** with the benefit-metric artefact.

## Not done in this run

- Learnings exit step skipped (non-interactive)
- Estimate prompt skipped
- No files saved; `pipeline-state.json` not updated; timing record not appended. These must be done in a session with write access.