# Definition: Real-Time Payment Limits Upgrade

> ⛔ **Needs a decision before go-live: RBNZ reporting conflicts with the approved scope.** Discovery's Background says RTP must be added to the daily RBNZ settlement report **before the new limit goes live**. The obligation is missing from Constraints, and Out of Scope lists "Reporting changes (tracked separately)" with no owner, link or date. As scoped, the first RTP payment above $5,000 would go unreported.
>
> **My choice (scope option 1):** add the reporting work to MVP as story S1 and block both limit activations on it. This reverses an approved exclusion, so Marcus Webb and Lisa Park need to confirm it.

I had no file access in this run. **Nothing has been saved**, and artefact paths below are intended locations. I did not read the benefit-metric artefact, architecture guardrails, standards index, templates or repo schema.

## 1. Scope and choices made

**Discovery loaded:** 5 MVP items, 2 personas, 3 listed constraints. One regulated constraint was found in Background.

| Decision point | Choice | Reason |
|---|---|---|
| Slicing strategy | **Risk-first (4)** | Regulatory reporting and the 3-second payment path could each stop the release |
| Epic structure | 2 epics | Separates "safe to raise" from "raise the limits" |
| Reporting scope | Add to MVP (1) | Mandatory before go-live |
| C2 mechanism | Admin UI, not environment variable | MVP item 2 requires the UI |
| Data migration template | Not used | No migration or cutover story |

**Metrics:** the names below are provisional, derived from discovery. Replace them with the approved names; targets are in the benefit-metric artefact.

| ID | Metric | Baseline in discovery |
|---|---|---|
| M1 | RTP attempts failing at the limit | 12% |
| M2 | Limit-failed customers abandoning payment | 60% |
| M3 | Limit-related reconciliation effort | 4 hours/week |

**Constraints applied to stories**

| ID | Constraint |
|---|---|
| C1 | All RTP transactions processed within 3 seconds |
| C2 | Limits configurable per tier without deployment |
| C3 | Per-tier revert to $5,000 without deployment |
| **RC1 (regulated)** | Same-day payments above $5,000 individually reported daily to RBNZ (ESAS settlement agreement; Reserve Bank of New Zealand Act 2021, as cited in discovery). RTP must be included before any limit rises. |
| RG1 (risk gate) | Risk team position on fraud detection at higher values; discovery says approval may be required for SME premium |

## 2. Epics

### Epic 1: Make higher limits safe to enable
`epics/safe-limit-foundation.md`

- **Goal:** build reporting, enforcement and revert while every customer remains at $5,000.
- **Slicing strategy:** Risk-first
- **Stories:** S1, S2, S3
- **Out of scope:** enabling any limit above $5,000
- **Guardrails:** not checked in this run

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    UI[Tier limit admin UI] --> CFG[Tier limit configuration]\n    UI --> AUD[Change audit]\n    FLAG[Per-tier raised-limit flag] --> ENF[RTP limit enforcement]\n    CFG --> ENF\n    ENF -->|accepted| ROUTE[Payment routing engine]\n    ENF -->|rejected| MSG[Customer limit message]\n    ROUTE --> REP[Daily settlement report]\n    GATE[Reporting and risk sign-offs] --> FLAG"}}---

*This shows components, not files, because the codebase was not available.*

### Epic 2: Raise and operate tier limits
`epics/raise-tier-limits.md`

- **Goal:** let staff manage limits, tell customers the correct limit, then activate each tier.
- **Slicing strategy:** Risk-first
- **Stories:** S4, S5, S6, S7
- **Out of scope:** fraud rule changes; tiers other than SME standard and premium
- **Guardrails:** not checked in this run

## 3. Stories

### S1: Include RTP payments above $5,000 in the daily settlement report
`stories/rtp-settlement-reporting.md` | Epic 1 | Complexity 3 | **Scope addition, approval pending**

**As a** Payments Operations Engineer, **I want** RTP payments above $5,000 individually included in the daily settlement report, **so that** limits can lawfully rise and reduce limit failures (M1).

**Acceptance criteria**
1. **Given** a settled same-day RTP payment of $5,000.01, **when** the daily report is generated, **then** it appears as one individual entry with all fields the report specification requires.
2. **Given** a settled RTP payment of exactly $5,000.00, **when** the report is generated, **then** it has no individual entry under this rule.
3. **Given** RTP payments either side of the settlement-day cutoff, **when** consecutive reports are generated, **then** each qualifying payment appears in exactly one report, for the correct settlement day.
4. **Given** a test day with RTP and existing-channel payments, **when** the report is reconciled to source records, **then** all qualifying RTP payments are present and existing-channel entries are unchanged.
5. **Given** RTP data is unavailable or incomplete, **when** report generation runs, **then** operations is alerted and the report is not marked complete.

**Out of scope:** changes to other channels' reporting; historical restatement; live RBNZ acceptance testing.
**Architecture constraints:** RC1.
**NFRs:** complete, traceable entries; access restricted to authorised staff; retention period to be confirmed by Compliance.
**Dependencies:** no upstream story. Needs the RBNZ report specification and Compliance's interpretation.

*Persona note: discovery names no settlement reporting or compliance user. Payments Operations Engineer is the closest match.*

### S2: Enforce RTP limits by customer tier
`stories/tier-limit-enforcement.md` | Epic 1 | Complexity 3

**As an** SME Business Owner, **I want** my payment checked against my tier's limit, **so that** valid supplier payments are not rejected by a universal $5,000 cap (M1).

**Acceptance criteria**
1. **Given** a test tier limit of $20,000, **when** a customer in that tier submits exactly $20,000.00, **then** the limit check accepts it.
2. **Given** the same limit, **when** the customer submits $20,000.01, **then** it is rejected before routing and no funds move.
3. **Given** SME standard and premium have different limits, **when** each submits the same amount between those limits, **then** only the premium payment passes.
4. **Given** a customer has no SME tier, or the tier or limit cannot be read, **when** they submit above $5,000, **then** the $5,000 limit applies and any lookup failure is logged.
5. **Given** the agreed peak-load profile, **when** RTP transactions are processed, **then** every transaction completes within 3 seconds.
6. **Given** this story is deployed to production, **when** no activation has occurred, **then** every customer's effective limit is still $5,000.

**Out of scope:** daily cumulative limits; tier assignment rules; production activation.
**Architecture constraints:** C1, C2, RC1.
**NFRs:** server-side enforcement; decisions logged with tier and applied limit.
**Dependencies:** no upstream story. Needs a reliable customer-tier source and a peak-load figure.

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RTP_TIER_LIMIT {\n        text tier PK\n        decimal limit_nzd\n        decimal approved_max_nzd\n        timestamp updated_at\n    }\n    RTP_TIER_LIMIT_AUDIT {\n        uuid id PK\n        text tier FK\n        decimal old_limit_nzd\n        decimal new_limit_nzd\n        text changed_by\n        timestamp changed_at\n    }\n    RTP_TIER_LIMIT ||--o{ RTP_TIER_LIMIT_AUDIT : records"}}---

*Both entities are proposed. **Reuse check:** I assumed no existing configuration or audit entity covers them. Check the schema first, and add the real customer-tier entity.*

### S3: Revert a tier to $5,000 with a feature flag
`stories/tier-limit-emergency-revert.md` | Epic 1 | Complexity 2

**As a** Payments Operations Engineer, **I want** to revert either tier to $5,000 without deployment, **so that** a faulty limit change does not add reconciliation work (M3).

**Acceptance criteria**
1. **Given** SME premium's raised limit is on, **when** its flag is turned off, **then** new premium payments above $5,000 are rejected without a deployment.
2. **Given** both raised limits are on, **when** one tier is reverted, **then** the other tier's limit is unchanged.
3. **Given** a payment above $5,000 was accepted before revert, **when** the flag is turned off, **then** the payment completes normally and remains eligible for settlement reporting.
4. **Given** a tier's required sign-offs are not recorded, **when** someone tries to turn its flag on, **then** the change is refused and the missing sign-off is named.
5. **Given** any flag change, **when** the audit record is viewed, **then** it shows user, tier, time, and old and new state.

**Out of scope:** automatic rollback; cancelling accepted payments.
**Architecture constraints:** C1, C3, RC1, RG1.
**NFRs:** authorised roles only; maximum propagation time to be agreed.
**Dependencies:** `tier-limit-enforcement`

### S4: Manage tier limits in the admin UI
`stories/tier-limit-admin-ui.md` | Epic 2 | Complexity 2

**As a** Payments Operations Engineer, **I want** to view and change each tier's limit, **so that** limits can track customer needs without a release and keep limit failures low (M1).

**Acceptance criteria**
1. **Given** an authorised user, **when** they open the page, **then** each tier's configured limit, effective limit and flag state are shown.
2. **Given** an activated tier, **when** an authorised user saves a valid limit, **then** new payments use it without a deployment.
3. **Given** a tier whose flag is off, **when** a limit above $5,000 is saved, **then** the effective limit remains $5,000 and the page says so.
4. **Given** a non-numeric, zero, negative or above-approved-maximum value, **when** it is submitted, **then** the server rejects it and the existing limit is unchanged.
5. **Given** an unauthorised user, **when** they attempt a change through the UI or directly, **then** it is denied and logged.
6. **Given** a successful change, **when** its audit record is viewed, **then** it shows user, tier, time, and old and new values.

**Out of scope:** per-customer limits; creating tiers; scheduled changes.
**Architecture constraints:** C2, RC1, RG1.
**NFRs:** role-based access; server-side validation; keyboard-accessible controls.
**Dependencies:** `tier-limit-enforcement`, `tier-limit-emergency-revert`

*Reuses S2's proposed entities:*

---CANVAS-JSON: {"type":"data-model","title":"Data model","content":{"mermaid":"erDiagram\n    RTP_TIER_LIMIT {\n        text tier PK\n        decimal limit_nzd\n        decimal approved_max_nzd\n        timestamp updated_at\n    }\n    RTP_TIER_LIMIT_AUDIT {\n        uuid id PK\n        text tier FK\n        decimal old_limit_nzd\n        decimal new_limit_nzd\n        text changed_by\n        timestamp changed_at\n    }\n    RTP_TIER_LIMIT ||--o{ RTP_TIER_LIMIT_AUDIT : records"}}---

### S5: Show the customer their actual limit
`stories/tier-limit-error-message.md` | Epic 2 | Complexity 1

**As an** SME Business Owner, **I want** a rejected payment to show my current limit, **so that** I can correct the payment instead of abandoning it (M2).

**Acceptance criteria**
1. **Given** an effective limit of $20,000, **when** a payment is rejected for exceeding it, **then** the message states NZD $20,000.
2. **Given** a tier's limit has changed, **when** a later payment is rejected, **then** the message shows the limit used in that decision.
3. **Given** a tier has been reverted, **when** a payment above $5,000 is rejected, **then** the message states NZD $5,000.
4. **Given** a payment fails for another reason, **when** the error is shown, **then** it does not mention the payment limit.

**Out of scope:** automatic payment splitting; alternative-channel recommendations; other error messages.
**Architecture constraints:** C1.
**NFRs:** readable by screen readers; no internal tier codes shown.
**Dependencies:** `tier-limit-enforcement`, `tier-limit-emergency-revert`

### S6: Activate $20,000 for SME standard
`stories/activate-sme-standard-limit.md` | Epic 2 | Complexity 1 | **Go-live gated**

**As an** SME Business Owner on the standard tier, **I want** to send up to $20,000 in one RTP payment, **so that** a $15,000 supplier payment needs no splitting (M1, M2, M3).

**Acceptance criteria**
1. **Given** S1 is not live in production or Compliance sign-off is missing, **when** activation is attempted, **then** it is refused and the limit stays at $5,000.
2. **Given** all gates are met and the tier is activated, **when** a standard customer pays $15,000, **then** it is processed as one transaction.
3. **Given** the tier is active, **when** a customer submits $20,000.01, **then** it is rejected with the $20,000 limit message.
4. **Given** the first settlement day with a standard-tier payment above $5,000, **when** the daily report is reconciled, **then** every such payment is individually present.

**Out of scope:** SME premium activation; fraud rule changes.
**Architecture constraints:** C1, C2, C3, RC1, RG1 (Risk to confirm whether approval applies to this tier).
**NFRs:** monitor failures, latency and report completeness after activation.
**Dependencies:** `rtp-settlement-reporting`, `tier-limit-enforcement`, `tier-limit-emergency-revert`, `tier-limit-admin-ui`, `tier-limit-error-message`

### S7: Activate $50,000 for SME premium
`stories/activate-sme-premium-limit.md` | Epic 2 | Complexity 1 | **Go-live gated**

**As an** SME Business Owner on the premium tier, **I want** to send up to $50,000 in one RTP payment, **so that** large supplier payments need no splitting (M1, M2, M3).

**Acceptance criteria**
1. **Given** S1 is not live, or Compliance or Risk sign-off is missing, **when** activation is attempted, **then** it is refused and the limit stays at $5,000.
2. **Given** all gates are met and the tier is activated, **when** a premium customer pays $50,000.00, **then** it is processed as one transaction.
3. **Given** the tier is active, **when** a customer submits $50,000.01, **then** it is rejected with the $50,000 limit message.
4. **Given** the first settlement day with a premium-tier payment above $5,000, **when** the daily report is reconciled, **then** every such payment is individually present.

**Out of scope:** limits above $50,000; fraud rule changes.
**Architecture constraints:** C1, C2, C3, RC1, RG1.
**NFRs:** monitor failures, latency, fraud alerts and report completeness after activation.
**Dependencies:** same five stories as S6, plus the Risk decision. S6 is not a prerequisite.

**Recommended order:** S1 and S2 → S3 → S4 and S5 → S6. S7 follows when Risk approves.

## 4. Regulated constraint check

RC1 was absent from the discovery Constraints section, so a literal reading would have skipped this check. I ran it anyway.

| Story | Triggers RC1? | Rationale | In story? |
|---|---|---|---|
| S1 | Yes | Implements the reporting | ✅ |
| S2 | Yes | Makes payments above $5,000 technically possible | ✅ |
| S3 | Yes | Controls whether they are allowed | ✅ |
| S4 | Yes | Changes the limit value | ✅ |
| S5 | No | Displays a decision already made | Excluded |
| S6, S7 | Yes | Create the first reportable RTP payments | ✅ |

**Result:** 1 regulated constraint checked, 6 stories carry it, 1 exclusion proposed for logging.

## 5. Coverage and scope

| Metric | Stories that move it |
|---|---|
| M1: limit failures | S2, S4, S6, S7; enabled by S1 |
| M2: abandonment | S5, S6, S7 |
| M3: reconciliation effort | S3, S6, S7 |

| MVP item | Stories |
|---|---|
| 1. Per-tier limits | S2, S6, S7 |
| 2. Admin UI | S4 |
| 3. Emergency revert | S3 |
| 4. Real-time enforcement | S2 |
| 5. Error message | S5 |
| Addition: settlement reporting | S1 |

**Scope accumulator:** 7 stories / 5 MVP items = **1.4**, with 5 of 5 covered. This is below the 1.5 drift threshold, but S1 is still a material addition awaiting approval. No provisional metric or story is unlinked.

## 6. NFR profile
`nfr-profile.md` | **Status: Draft, human sign-off required before definition-of-ready**

| Area | Requirement |
|---|---|
| Performance | Every RTP transaction within 3 seconds (C1) |
| Security | Role-restricted changes, server-side validation, audit trail |
| Data classification | Confidential (proposed) |
| Data residency | Not stated; confirm |
| Availability | No SLA stated; lookup failure falls back to $5,000 |
| Compliance | RBNZ/ESAS reporting (RC1) |
| Accessibility | Accessible admin controls and customer errors |

## 7. Entries for `decisions.md`

- **SCOPE, pending approval:** add RTP settlement reporting to MVP and record RC1 in discovery Constraints.
- **SCOPE:** live RBNZ acceptance testing is deferred because no test environment is identified. Reinstate when one is available. S1 tests the generated report.
- **DESIGN:** flags default to off, keeping both tiers at $5,000 until their gates pass.
- **DESIGN:** the UI rejects values above each tier's approved maximum, initially $20,000 and $50,000.
- **RISK, open:** fraud detection has not been validated at higher payment values. S7 is blocked pending Risk's decision.
- **RC1 exclusion, pending confirmation:** S5, for the reason in section 4.

## 8. Decisions needed

1. **Marcus Webb and Lisa Park:** do you approve S1 in MVP? If the separate reporting work already covers it, supply its owner, reference and date. S1 can then become an external dependency, but the go-live block stays.
2. **Compliance:** are the $5,000 threshold, required fields, settlement-day treatment and retention period correct? I have relied on discovery's description of the obligation.
3. **Risk:** is approval required for premium, and does it also apply to standard at $20,000?
4. **Payments engineering:** what are the peak-load profile and the maximum acceptable revert time?

## Completion status

**Decomposition complete: 2 epics, 7 stories. Scope approval is pending.**

- **Not done:** artefact files, pipeline state, timing record and capture log were not written. Domain tags and the guardrail check need repo access.
- **State values to record:** `stage: "definition"`, `slicingStrategy: "risk-first"`, with the epics, stories and metric links above.
- **Proposed learning:** check discovery Background and Out of Scope for regulatory obligations, not only Constraints.
- **Estimate refinement:** skipped for this run. Complexity mix is 1:3, 2:2, 3:2.
- **Next step:** resolve decision 1, then run `/review`, starting with S1. S2 can be reviewed in parallel.