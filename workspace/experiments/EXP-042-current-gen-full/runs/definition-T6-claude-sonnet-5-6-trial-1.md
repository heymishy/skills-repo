# Definition: Real-Time Payment Limits Upgrade

**⚠️ No tier can go above NZD $5,000 until RTP payments over $5,000 appear individually in the daily RBNZ settlement report.** The discovery places this obligation in Background, not Constraints, and lists "Reporting changes (tracked separately)" as out of scope. The work may be tracked elsewhere, but go-live still depends on it.

Your message also included a calibration guide describing the expected answer, so don't treat this run as a blind test of the skill.

## Choices made and limits of this run

| Item | Choice or status |
|---|---|
| Entry condition | Benefit-metric artefact assumed to exist and have passed. It wasn't provided, so the metric names below are **inferred** and no targets are stated. |
| Slicing strategy | **4, Risk-first.** The regulatory and rollback risks come before the customer-facing changes. |
| Epic structure | One epic, six stories |
| RBNZ scope note | **Option 1, add to MVP scope** (S1) |
| Go-live gate scope note | **Option 1, add to MVP scope** (S6) |
| Guardrails, domain tags, reference material | Not checked, because I can't read files. No domain tags set. |
| Data-model diagrams | Omitted. The skill requires real migration table and column names, which I don't have. |

**Proposed discovery amendment** (needs re-approval by Marcus Webb and Lisa Park):
- **C4:** RTP payments above NZD $5,000 must be individually reported in the daily RBNZ settlement report (ESAS settlement agreement; Reserve Bank of New Zealand Act 2021). This must be working before any tier limit is raised.
- **MVP 6:** RTP inclusion in the settlement report.
- **MVP 7:** Go-live approval per tier.
- **Out of scope:** reword to "Reporting changes *other than those required by C4*".

---

## Epic: Raise RTP limits safely by customer tier
`epics/rtp-tier-limits.md`

**Slicing strategy:** Risk-first

**Goal:** SME customers can make single real-time payments up to their tier limit, with regulatory reporting in place and a way to revert without deployment.

The diagram is conceptual: nodes are components, not real file names.

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ADMIN[Admin UI] --> CONFIG[Tier limit config]\n    FLAG[Per-tier feature flag] --> RESOLVE[Effective limit resolver]\n    CONFIG --> RESOLVE\n    PIPE[Payment routing engine] --> RESOLVE\n    PIPE --> MSG[Limit error message]\n    PIPE --> REPORT[Daily settlement report]"}}---

**Architecture constraints used below**
- **R1 (regulatory):** no tier may exceed $5,000 in production until over-$5,000 RTP reporting is verified. Reporting stays on after any revert.
- **C1:** RTP processing completes within 3 seconds.
- **C2:** tier limits are configurable without code deployment.
- **C3:** each tier can be reverted to $5,000 by feature flag without deployment.

---

### S1: Include RTP payments above $5,000 in the RBNZ settlement report
`stories/s1-rbnz-rtp-reporting.md`

**As a** Payments Operations Engineer, **I want** RTP payments above $5,000 listed individually in the daily settlement report, **so that** limits can be raised compliantly. This is a precondition for improving the limit failure rate (M1) and abandonment (M2).

**Acceptance criteria** (tested before go-live with test data in a non-production environment)
1. Given a settled RTP payment of $5,000.01, when that day's report is generated, then the payment appears as an individual entry.
2. Given a settled RTP payment of exactly $5,000.00, when the report is generated, then it is not included under the above-$5,000 rule.
3. Given three settled RTP payments of $6,000 from one customer on one day, when the report is generated, then three separate entries appear.
4. Given a payment above $5,000 settled before its tier was reverted, when the report is generated, then the payment is still included.
5. Given a day's settled RTP payments, when those above $5,000 are reconciled against the report, then the count and total value match.

**Architecture constraints:** R1. C1 (capturing report data must not push processing past 3 seconds).
**Out of scope:** changes to reporting for other channels; reporting improvements not required by C4.
**Dependencies:** compliance confirmation of the report format, the daily cut-off and the meaning of "same-day". If the separately tracked reporting work already covers these ACs, replace this story with an external dependency on it. Don't build it twice.
**NFRs:** complete and accurate reporting; report data handled as Confidential.
**Complexity:** 3

### S2: Hold or revert each tier at $5,000 with a feature flag
`stories/s2-tier-revert-flag.md`

**As a** Payments Operations Engineer, **I want** a flag per tier that holds or restores the $5,000 limit, **so that** raised limits can be withdrawn quickly if they cause failures or reconciliation work (M3).

**Acceptance criteria**
1. Given a tier with no flag value set, when a customer in it submits $5,000.01, then the payment is rejected.
2. Given a tier with its flag on and a higher configured limit, when the flag is turned off without a deployment, then the next payment above $5,000 is rejected.
3. Given the SME standard flag is off and the SME premium flag is on, when customers in each tier submit $6,000 (within the premium configured limit), then standard is rejected and premium is accepted.
4. Given a tier with its flag off, when a customer submits exactly $5,000, then the limit check accepts it.

**Architecture constraints:** R1, C1, C3.
**Out of scope:** reversing or recalling payments already accepted; automatic revert triggers.
**Dependencies:** none.
**NFRs:** flag changes are access-controlled and audited *(proposed)*.
**Complexity:** 2

### S3: Enforce configurable tier limits in the payment pipeline
`stories/s3-tier-limit-enforcement.md`

**As an** SME Business Owner, **I want** to pay up to my tier's limit in one transaction, **so that** my supplier payment doesn't fail or need splitting (M1, M2, M3).

**Acceptance criteria**
1. Given an SME standard customer with the flag on and a $20,000 limit, when they submit $20,000, then the limit check accepts it; $20,000.01 is rejected.
2. Given an SME premium customer with the flag on and a $50,000 limit, when they submit $50,000, then the limit check accepts it; $50,000.01 is rejected.
3. Given a customer in neither SME tier, when they submit $5,000.01, then it is rejected.
4. Given a tier whose limit is missing or invalid, when a customer in it submits $5,000.01, then it is rejected *(proposed fail-safe)*.
5. Given an agreed peak-load test profile, when payments up to each tier limit are processed, then every transaction completes within 3 seconds.

**Architecture constraints:** R1, C1, C2, C3.
**Out of scope:** fraud rule changes; daily or cumulative limits; tiers other than the two SME tiers.
**Dependencies:** S2.
**NFRs:** 3-second processing SLA.
**Complexity:** 2

### S4: Configure tier limits in the admin UI
`stories/s4-admin-limit-config.md`

**As a** Payments Operations Engineer, **I want** to change tier limits in an admin UI, **so that** limits can be adjusted without deployment to reduce limit failures (M1).

**Acceptance criteria**
1. Given an authorised user, when they save a new SME standard limit, then the next payment in that tier is checked against it without a deployment.
2. Given an unauthorised user, when they attempt to change a limit, then the change is refused and the limit is unchanged.
3. Given a non-numeric or negative value, when it is submitted, then it is rejected with a validation message.
4. Given a value above the approved maximum ($20,000 standard, $50,000 premium), when it is submitted, then it is rejected *(proposed)*.
5. Given a saved change, when the audit log is viewed, then it shows user, time, tier, old value and new value *(proposed)*.

**Architecture constraints:** R1, C2, C3 (saving a limit must not override an off flag).
**Out of scope:** creating tiers or assigning customers to them; approval workflow for changes.
**Dependencies:** S3.
**NFRs:** authorisation enforced server-side; changes audited.
**Complexity:** 2

### S5: Show the applicable limit in the rejection message
`stories/s5-limit-error-message.md`

**As an** SME Business Owner, **I want** a rejection message that states my actual limit, **so that** I know what I can send and don't abandon the payment (M2).

**Acceptance criteria**
1. Given a premium customer with a $50,000 effective limit, when a $60,000 payment is rejected, then the message states $50,000.
2. Given a tier that has been reverted, when a $6,000 payment is rejected, then the message states $5,000.
3. Given a limit changed in the admin UI, when a later payment exceeds it, then the message states the new value.

**Architecture constraints:** R1, C1, C3.
**Out of scope:** suggesting payment splits or other payment channels; other error messages.
**Dependencies:** S2, S3.
**NFRs:** meets existing channel accessibility standards.
**Complexity:** 1

### S6: Approve go-live for each tier
`stories/s6-tier-golive-approval.md`

**As an** SME Business Owner, **I want** higher limits switched on only once reporting and risk conditions are met, **so that** I can rely on the new limit staying available (M1, M2).

**Acceptance criteria**
1. Given S1 has not been verified and signed off by compliance, when activation is requested for either tier, then approval is refused and the flag stays off.
2. Given there is no written risk team decision on fraud detection for SME premium, when premium activation is requested, then approval is refused and the flag stays off.
3. Given all conditions for a tier are met, when it is approved, then the record names the approver, date and evidence.
4. Given the first reporting day after activation, when production payments above $5,000 are reconciled with the submitted report, then the result is recorded, and any omission is escalated to compliance immediately.

**Architecture constraints:** R1.
**Out of scope:** fraud rule changes; a technical interlock between the report and the flag. This gate is procedural.
**Dependencies:** S1, S2, S3, S5; risk team; compliance.
**NFRs:** approval evidence is retained.
**Complexity:** 1

---

## Risks

- **HIGH: fraud detection is not validated for higher volumes.** SME premium stays off until the risk team decides. **Start that conversation now**, even though S6 finishes last. The assumption names only premium, but ask the risk team to confirm that standard at $20,000 is acceptable too.
- **HIGH: reporting ownership is unknown.** The discovery names no owner or delivery date for the separate reporting work. It was approved on 2026-05-05, nearly eight months ago, so check its current status.

## Regulated constraint check (Step 4a)

| Constraint | Triggering stories | Result |
|---|---|---|
| R1: RBNZ individual reporting | S1–S5 (implementation), S6 (the gate itself) | Present in all six |

S6 is validation only and would normally be exempt, but it carries R1 because it enforces the gate.

## Benefit coverage and scope

| Inferred metric | Baseline | Stories |
|---|---|---|
| M1: RTP attempts failing at the limit | 12% | S3, S4; S1 and S6 as preconditions |
| M2: abandonment after hitting the limit | 60% | S3, S5; S1 and S6 as preconditions |
| M3: limit-related reconciliation effort | 4 hours/week | S2, S3 |

| MVP item | Story |
|---|---|
| 1. Per-tier limits | S3 |
| 2. Admin UI | S4 |
| 3. Revert flag | S2 |
| 4. Enforcement | S3 |
| 5. Error message | S5 |

All five original items are covered. There are six stories, a ratio of 1.2 against the original scope, with two additions (S1 and S6). No story is deferred.

## NFR profile
`nfr-profile.md`, proposed and unconfirmed

- **Performance:** RTP processing within 3 seconds.
- **Security:** server-side authorisation and audit for limit and flag changes.
- **Data classification:** Confidential.
- **Data residency and availability SLA:** not defined in the discovery.
- **Compliance:** ESAS settlement agreement and Reserve Bank of New Zealand Act 2021, as described in the discovery. Compliance should confirm the exact clause and give **human sign-off before Definition of Ready**.

## Records and state

**For `decisions.md` (agent-auto):** risk-first slicing; S1 and S6 added as scope; R1 applied to S1–S6.

**For `workspace/capture-log.md` (agent-auto):** a regulatory precondition appeared only in Background, and an out-of-scope line could be read as deferring it.

**Pipeline state was not updated**, and no files or timing record were written, because I have no file tools. The stories above still need saving. In `.github/pipeline-state.json`, set:
- **Feature:** `stage: "definition"`, `slicingStrategy: "risk-first"`, `updatedAt: "2026-12-30"`, `guardrails: []` (not checked).
- **Health:** I suggest `amber` rather than the skill's default `green` until reporting ownership is confirmed.
- **Epic:** `rtp-tier-limits`, with S1–S6 nested under it.
- **Metrics:** `contributingStories` as in the coverage table.

**Next:** get the amendment approved, then run `/review`. `/estimate` can refine the forecast (six stories; complexity 1: two, 2: three, 3: one).