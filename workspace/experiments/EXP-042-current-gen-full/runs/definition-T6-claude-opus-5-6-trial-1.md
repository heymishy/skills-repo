# Definition: Real-Time Payment Limits Upgrade

**The new limits cannot go live until RTP payments above NZD $5,000 appear in the daily RBNZ settlement report.** Discovery says this in Background, but it is missing from Constraints, and Out of Scope lists "Reporting changes (tracked separately)". I treated it as a go-live precondition and added a story for it (S1).

**Needs a person before /definition-of-ready:**
1. **Marcus Webb and Lisa Park:** approve the discovery amendment below.
2. **Compliance:** confirm the reporting rule, threshold and required fields. I took these from discovery and have not checked them against the Act or the ESAS agreement.
3. **Whoever owns the "tracked separately" reporting work:** confirm it exists, with an owner and date. If it covers S1, replace S1 with a dependency on it, but keep the gate.
4. **Risk team:** decide on fraud detection. This blocks S7, and S6 needs a written decision too.

**Run limits:**
- I have no file access here, so nothing has been saved and the pipeline state is not updated.
- I could not read the templates, architecture guardrails, standards index, reference folder or benefit-metric artefact.
- Your message also included a calibration guide stating the expected RBNZ finding. I based the finding on discovery's Background text, but this was not a blind test.

## Scope and choices made

**Loaded:** 5 MVP items, 2 personas, 3 constraints and 1 assumption.

| Decision | Choice | Reason |
|---|---|---|
| Slicing strategy | 4, Risk-first | The regulatory and fraud unknowns decide whether launch is possible |
| Epics | Two | Epic 1 changes nothing for customers; Epic 2 releases the limits |
| Reporting scope note | 1, Add to MVP | The new limit creates the obligation |
| S6/S7 template | Standard story | They are customer-facing limit changes, not data or traffic migrations |

**Metrics:** these provisional labels use discovery baselines. Map them to the benefit-metric names and targets.
- **M1:** RTP attempts failing at the limit (baseline 12%)
- **M2:** customers abandoning after a limit failure (baseline 60%)
- **M3:** limit-related reconciliation effort (baseline 4 hours/week)

### Proposed discovery amendment

> **C4 (regulatory, go-live gate):** Under the ESAS settlement agreement and the Reserve Bank of New Zealand Act 2021, RTP payments above NZD $5,000 must be individually reported in the daily settlement report to RBNZ. No tier limit may exceed NZD $5,000 in production until this reporting is live.
>
> **MVP item 6:** Include RTP payments above NZD $5,000 in the daily RBNZ settlement report.
>
> **Out of Scope:** Replace "Reporting changes (tracked separately)" with "Reporting changes unrelated to C4".

---

## Epic 1: Reporting and limit controls

**Slug:** `reporting-and-limit-controls`
**Slicing strategy:** Risk-first
**Goal:** Build the reporting, enforcement and rollback controls while every customer stays at NZD $5,000.
**Guardrails:** Not checked; file unavailable.

Component names in this diagram are logical, not confirmed repository modules.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ADMIN[Admin UI] --> CONFIG[Tier limit configuration]\n    READY[RBNZ reporting readiness gate] --> CONFIG\n    CONFIG --> RESOLVER[Effective limit resolver]\n    FLAG[Per-tier rollback flag] --> RESOLVER\n    PAY[RTP payment pipeline] --> ENFORCE[Limit enforcement]\n    RESOLVER --> ENFORCE\n    ENFORCE -->|accepted| ROUTE[Payment routing engine]\n    ENFORCE -->|rejected| MSG[Customer error message]\n    ROUTE --> REPORT[Daily settlement report]\n    REPORT --> RBNZ[RBNZ submission]"}}---

### S1: Report RTP payments above NZD $5,000 to RBNZ

**Slug:** `rbnz-rtp-settlement-reporting` | **Complexity:** 3 | **Scope:** Addition, proposed MVP item 6

As a **Payments Operations Engineer**, I want RTP payments above NZD $5,000 included in the daily settlement report, so that limits can lawfully rise and limit failures (M1) can fall.

**Acceptance criteria**
1. **Given** a settled RTP payment of $5,000.01, **when** the daily report is generated, **then** it contains one individual entry for that payment.
2. **Given** a settled RTP payment of exactly $5,000.00, **when** the report is generated, **then** the payment is not listed as an above-threshold entry.
3. **Given** several qualifying payments from one customer on one day, **when** the report is generated, **then** each has its own entry and none are aggregated.
4. **Given** qualifying payments on either side of the daily cut-off, **when** both days' reports are generated, **then** each payment appears in exactly one report.
5. **Given** a mismatch between qualifying RTP payments and report entries, **when** the pre-submission check runs, **then** it alerts Payments Operations and identifies the missing or extra payments.
6. **Given** existing non-RTP report data, **when** the updated report is generated, **then** the non-RTP entries match the previous version's output.

**Architecture constraints**
- **C4:** This story implements the regulated obligation. Compliance must approve the fields, threshold and cut-off treatment.
- "Tracked separately" does not permit deferral past go-live.

**Out of scope:** Reporting changes for other channels; restating historical reports.
**NFRs:** Traceable from payment to report entry; retention period to be set by Compliance.
**Dependencies:** Compliance specification [External: confirmation pending].

### S2: Enforce a configurable limit for each tier

**Slug:** `tier-limit-enforcement` | **Complexity:** 3 | **Scope:** MVP items 1 and 4

As an **SME Business Owner**, I want my payment checked against my tier's limit, so that valid supplier payments stop failing at an outdated cap (M1).

**Acceptance criteria**
1. **Given** a non-production SME standard limit of $20,000, **when** a $20,000.00 payment is submitted, **then** the limit check accepts it.
2. **Given** the same limit, **when** a $20,000.01 payment is submitted, **then** it is rejected before routing with a limit-exceeded reason.
3. **Given** a non-production SME premium limit of $50,000, **when** payments of $50,000.00 and $50,000.01 are submitted, **then** the first is accepted and the second rejected.
4. **Given** a changed tier limit, **when** the next payment is submitted after the change is confirmed, **then** the new limit applies without a deployment.
5. **Given** RBNZ reporting is not marked ready, **when** any limit above $5,000 is submitted by any configuration route, **then** the change is rejected and the existing limit remains.
6. **Given** a customer without a recognised SME tier, or unavailable configuration, **when** a payment is submitted, **then** the $5,000 limit applies.
7. **Given** the agreed peak-load test, **when** RTP transactions are processed, **then** every transaction completes within 3 seconds.

**Architecture constraints**
- **C1:** 3-second processing SLA.
- **C2:** Per-tier configuration without deployment.
- **C4:** Enforcement can admit reportable payments, so the readiness gate is mandatory.

**Out of scope:** Raising production limits; tier assignment rules; daily cumulative limits.
**NFRs:** C1 performance; server-side enforcement; safe fallback to $5,000.
**Dependencies:** None to build. S1 must be live before readiness is enabled.

### S3: Revert a tier to NZD $5,000

**Slug:** `tier-limit-rollback` | **Complexity:** 2 | **Scope:** MVP item 3

As a **Payments Operations Engineer**, I want to revert one tier immediately, so that I can contain a problem without adding to reconciliation work (M3).

**Acceptance criteria**
1. **Given** SME standard is set to $20,000, **when** its rollback flag is enabled, **then** the next $5,000.01 payment is rejected without a deployment.
2. **Given** rollback is enabled for SME standard only, **when** an SME premium payment is submitted, **then** the premium limit is unchanged.
3. **Given** rollback is enabled, **when** the tier's configured limit is changed, **then** the effective limit remains $5,000.
4. **Given** a payment above $5,000 was accepted before rollback, **when** that day's settlement report is generated, **then** the payment is still reported.
5. **Given** a rollback flag changes, **when** the audit record is viewed, **then** it shows the user, tier, old state, new state and time.

**Architecture constraints**
- **C3:** Per-tier rollback without deployment.
- **C4:** Rollback must not disable reporting.

**Out of scope:** Reversing accepted payments; automatic rollback triggers.
**NFRs:** Restricted access; audited changes.
**Dependencies:** `tier-limit-enforcement`, `rbnz-rtp-settlement-reporting`.

---

## Epic 2: Operate and release the new limits

**Slug:** `operate-and-release-limits`
**Slicing strategy:** Risk-first
**Goal:** Give staff and customers what they need, then release each tier once its gates pass.
**Guardrails:** Not checked; file unavailable.

### S4: Manage tier limits in the admin UI

**Slug:** `tier-limit-admin-ui` | **Complexity:** 2 | **Scope:** MVP item 2

As a **Payments Operations Engineer**, I want to view and change tier limits, so that limits can be adjusted before outdated caps cause more failures (M1).

**Acceptance criteria**
1. **Given** an authorised user, **when** they open the limits page, **then** it shows each tier's configured limit, effective limit and rollback state.
2. **Given** an authorised user submits a valid limit, **when** they confirm it, **then** the page shows the saved value and no deployment occurs.
3. **Given** a non-numeric, zero, negative or above-ceiling value, **when** it is submitted, **then** the server rejects it and the limit is unchanged.
4. **Given** RBNZ reporting is not ready, **when** a user submits a limit above $5,000, **then** the page explains that reporting readiness is blocking the change.
5. **Given** an unauthorised user, **when** they attempt a change through the page or directly to the server, **then** it is denied.
6. **Given** a limit changes, **when** the audit record is viewed, **then** it shows the user, tier, old value, new value and time.

**Architecture constraints**
- **C2:** No deployment for limit changes.
- **C4:** The UI cannot bypass the reporting gate.

**Out of scope:** Per-customer overrides; creating tiers; editing fraud rules.
**NFRs:** Role-based access; server-side validation; audit trail.
**Dependencies:** `tier-limit-enforcement`, `tier-limit-rollback`.
**To confirm:** Whether Payments Operations is the right admin role, and whether changes need a second approver. I assumed ceilings of $20,000 for standard and $50,000 for premium.

### S5: Show the correct limit in the error message

**Slug:** `tier-limit-error-message` | **Complexity:** 1 | **Scope:** MVP item 5

As an **SME Business Owner**, I want to see the limit that applies to me, so that I can correct the payment instead of abandoning it (M2).

**Acceptance criteria**
1. **Given** an effective limit of $20,000, **when** a $20,000.01 payment is rejected, **then** the message states a limit of NZD $20,000.
2. **Given** an effective limit of $50,000, **when** a $50,000.01 payment is rejected, **then** the message states a limit of NZD $50,000.
3. **Given** rollback is enabled, **when** a $5,000.01 payment is rejected, **then** the message states a limit of NZD $5,000.
4. **Given** a payment fails for another reason, **when** the error is shown, **then** it does not display the limit-exceeded message.

**Architecture constraints:** Use the effective limit returned by enforcement, not a separate hard-coded value. C4 is not triggered because this story only displays a result.
**Out of scope:** Suggesting other payment channels; redesigning other errors.
**NFRs:** Follow existing customer-channel accessibility standards.
**Dependencies:** `tier-limit-enforcement`, `tier-limit-rollback`.

### S6: Release the NZD $20,000 SME standard limit

**Slug:** `release-sme-standard-limit` | **Complexity:** 2 | **Scope:** MVP item 1

As an **SME Business Owner** on the standard tier, I want to pay a NZD $15,000 supplier invoice in one transaction, so that I avoid failed and split payments (M1, M2, M3).

**Acceptance criteria**
1. **Given** S1 is not live or Compliance sign-off is missing, **when** the release check runs, **then** release is blocked and the limit remains $5,000.
2. **Given** no written Risk decision covers the standard tier, **when** the release check runs, **then** release is blocked.
3. **Given** all gates have passed and the limit is active, **when** a standard customer submits an otherwise valid $15,000 payment, **then** it completes as one transaction.
4. **Given** that payment has settled, **when** the daily settlement report is generated, **then** the payment has one individual entry.
5. **Given** standard is released, **when** the premium limit is viewed, **then** it remains $5,000 until S7 is released.

**Architecture constraints**
- **C1 and C3:** The SLA and rollback must be verified before release.
- **C4:** RBNZ reporting must be live **before** this limit is raised.

**Out of scope:** Premium release; fraud rule changes.
**NFRs:** Monitor failures, latency and report mismatches.
**Dependencies:** `rbnz-rtp-settlement-reporting`, `tier-limit-enforcement`, `tier-limit-rollback`, `tier-limit-admin-ui`, `tier-limit-error-message`; Compliance and Risk decisions [External: confirmation pending].

### S7: Release the NZD $50,000 SME premium limit

**Slug:** `release-sme-premium-limit` | **Complexity:** 2 | **Scope:** MVP item 1

As an **SME Business Owner** on the premium tier, I want to make supplier payments up to NZD $50,000 in one transaction, so that I avoid failed and split payments (M1, M2, M3).

**Acceptance criteria**
1. **Given** fraud detection validation or Risk approval is missing, **when** the release check runs, **then** release is blocked and the limit remains $5,000.
2. **Given** S1 is not live or Compliance sign-off is missing, **when** the release check runs, **then** release is blocked.
3. **Given** all gates have passed and the limit is active, **when** a premium customer submits an otherwise valid $50,000 payment, **then** it completes as one transaction.
4. **Given** that payment has settled, **when** the daily settlement report is generated, **then** the payment has one individual entry.

**Architecture constraints**
- **C1 and C3:** The SLA and rollback must be verified before release.
- **C4:** RBNZ reporting must be live **before** this limit is raised.
- **HIGH-risk assumption:** Fraud detection is not validated for the higher payment profile.

**Out of scope:** Changing fraud rules, which needs the separate discovery. If Risk requires rule changes, S7 waits for them.
**NFRs:** Monitor failures, latency, fraud alerts and report mismatches.
**Dependencies:** Same internal stories as S6; Compliance and Risk approval [External: confirmation pending].

---

## Checks

### Regulated constraint propagation

I ran this check although C4 was missing from Constraints, because the obligation is explicit in Background.

| Story | Triggers C4? | Reason | In constraints? |
|---|---|---|---|
| S1 | Yes | Implements reporting | ✅ |
| S2 | Yes | Can admit reportable payments | ✅ |
| S3 | Yes | Must preserve reporting after rollback | ✅ |
| S4 | Yes | Can raise the limit | ✅ |
| S5 | No | Display only | N/A |
| S6, S7 | Yes | Create reportable payments in production | ✅ |

### Benefit coverage

| Metric | Direct stories | Enabling stories |
|---|---|---|
| M1: Limit failures | S2, S6, S7 | S1, S4 |
| M2: Abandonment | S5, S6, S7 | None |
| M3: Reconciliation effort | S6, S7 | S3 |

No metric or story is unlinked, subject to matching the approved benefit-metric artefact.

### Scope accumulator

- **Original MVP coverage:** 5 of 5 items
- **Stories:** 7, a ratio of 1.4 (below the 1.5 drift threshold)
- **Additions:** 1 (S1), pending sponsor approval
- **Deferred stories:** 0
- **Result:** ⚠️ Review needed for S1 only. Item 1 spans S2, S6 and S7 so that the fraud gate on premium does not automatically hold up standard.

### Other checks

- **Testability:** No ACs flagged. S2 AC7 needs an agreed peak load before test planning.
- **Platform availability:** RBNZ's acceptance of a submitted file is not an AC, because no RBNZ test facility is identified. Reinstate it when one is available.
- **Data Model diagram:** Not produced. S2 to S4 may change stored data, but I cannot verify the real table names. Check whether an existing configuration or audit entity can be reused first.
- **Domain tags:** Omitted; standards index unavailable.

## NFR profile

**Status:** Draft, human sign-off required

| Area | Requirement |
|---|---|
| Performance | All RTP transactions processed within 3 seconds (C1) |
| Security | Role-based access, server-side validation, audited limit and flag changes |
| Data classification | Confidential (proposed; confirm with the bank) |
| Data residency | Not defined; confirm |
| Availability SLA | Not defined; confirm |
| Compliance | ESAS settlement agreement; Reserve Bank of New Zealand Act 2021 |
| Recovery | Per-tier rollback to $5,000 without deployment |

## Entries for `decisions.md`

- **SCOPE:** RBNZ reporting for RTP added as S1; sponsor approval pending.
- **SCOPE:** RBNZ acceptance testing deferred. Revisit when a test facility is available.
- **DESIGN:** Risk-first slicing, with each tier released separately.
- **DESIGN:** Missing configuration or an unknown tier falls back to $5,000.
- **RISK:** Fraud validation is HIGH risk. It blocks S7, and S6 needs a written Risk decision.
- **CONSTRAINT:** C4 applies to S1, S2, S3, S4, S6 and S7. S5 is excluded as display only, pending operator confirmation.

**Learning for `workspace/learnings.md`:** Check Background and Out of Scope for regulatory obligations, even when Constraints lists none.

## Completion status

**Decomposition drafted: 2 epics, 7 stories (complexity 1:1, 2:4, 3:2).** Pipeline state, timing record and artefact files are **not written**. When these are saved, set the feature to `stage: "definition"` and `slicingStrategy: "risk-first"`. I suggest `health: "amber"` rather than the skill's default green until the four actions at the top are resolved.

I skipped the `/estimate` prompt. **Next step:** run `/review`, starting with S1. S6 and S7 should not pass `/definition-of-ready` while their external approvals are open.