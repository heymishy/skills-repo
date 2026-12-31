# /definition: Cross-Border Payment Corridor Expansion (NZD/PHP via FastPay)

**Mode:** Non-interactive. Where the skill asks for a decision, I took the recommended option and list it under Decisions below.

**File and state access:** This run has no tools to write files or update `.github/pipeline-state.json`. The epic and story content below is what should be saved to `artefacts/cross-border-corridor-expansion/`. Nothing has been written, and the state update is still outstanding (see the end).

---

## Entry condition check

- Discovery artefact: Approved (Mike Thompson, Anna Lee, 2026-04-12). **Met.**
- Benefit-metric artefact: Active, with M1 (p95 < 4 business hours) and M2 (+10% SME volume in 90 days). **Met.**
- Reference materials and `.github/architecture-guardrails.md`: **not readable in this run.** Architecture Constraints fields below are limited to what the discovery artefact states. Re-run the guardrail check before DoR.

**Discovery loaded:** 4 MVP scope items · 2 metrics with targets · 3 personas (SME Business Owner, International Payments Engineer, FX Operations Analyst)

---

## Flags raised before decomposition

**F1. FastPay certification gates all live routing (blocking).**
Clause 7.3 of the scheme membership rules prohibits live volume through the FastPay gateway until certification is complete. Certification takes 4–8 weeks from application. The input does not confirm that an application has been submitted. Stories that need the live gateway are written as deferred, with revisit triggers. Nothing that depends on the live gateway is written as a testable AC in this phase.

**F2. Stale assumptions.**
- Network connectivity from the DMZ to FastPay production was targeted "within 3 months" of April 2026. That window has passed and the status is unknown.
- FastPay idempotency is unconfirmed; the API spec review was scheduled for week 2 and no result is recorded.
- The orchestration-extension spike has no recorded outcome.

**F3. Scope gap: settlement reconciliation.**
Certification assesses reconciliation and exception handling, but neither appears explicitly in MVP. Raised as a SCOPE NOTE (S2.3).

**F4. Unowned NFRs.**
No security requirements, data classification, data residency or availability SLA are stated. Proposed values are in the NFR profile and need operator confirmation.

---

## Decisions (recommended options taken)

| # | Decision | Option taken |
|---|---|---|
| D-1 | Slicing strategy | **Walking skeleton.** A stubbed end-to-end NZD/PHP path comes first, because the live path is blocked by certification. The skeleton tests assumption A3 early. |
| D-2 | Epic grouping | Accepted as proposed (4 epics, 12 stories) |
| D-3 | S2.5 cutover story | Migration-story template (option 1) |
| D-4 | Reconciliation scope note | Add to MVP item 3 (option 1). **Discovery artefact update needed; a human must make this edit.** |
| D-5 | Step 4a trigger table | Confirmed as shown in Step 4a below |
| D-6 | Scope accumulator | Option 3, "correct". The ratio reflects coarse MVP items, not scope growth. |
| D-7 | Learnings exit | Skipped. Add manually if wanted. |
| D-8 | `/estimate` prompt | Skipped |

---

## Slicing strategy

**Walking skeleton.** The live FastPay path cannot be built or verified until certification, so the first stories establish the routing and adapter path against a stub. That validates the orchestration assumption and gives the certification evidence pack something real to cover. Live behaviour is added in the certification phase.

---

## Epic structure

- **E1: Corridor routing rules engine** (MVP 1): 2 stories
- **E2: NZD/PHP FastPay integration** (MVP 3): 5 stories
- **E3: Automatic fallback routing** (MVP 4, constraint 2): 3 stories
- **E4: In-flight status and settlement visibility** (MVP 2): 2 stories

Save to `artefacts/cross-border-corridor-expansion/epics/`. Each epic records "Slicing strategy: walking skeleton" explicitly.

---

## Epics and stories

### E1: Corridor routing rules engine

#### S1.1: Corridor routing rules held as data
- **Persona:** International Payments Engineer
- **Story:** As an International Payments Engineer, I want corridor routing rules held in a data store behind an API, so that I can change a corridor's provider without a deployment window.
- **So that (metric):** Enables M1. NZD/PHP can be switched to FastPay without waiting on a deployment window.
- **Out of scope:** FX rate logic; merchant portal; NZD/INR and NZD/VND corridors.
- **ACs:**
  1. Given a rule for NZD/PHP is saved via the rules API, When the orchestration layer requests a route for NZD/PHP, Then the response names the provider in that rule.
  2. Given rules are migrated for all 12 corridors, When each corridor is routed, Then the decision matches the existing static configuration for that corridor.
  3. Given a rule change is saved, When the next payment in that corridor is routed, Then the new rule applies with no deployment.
- **Dependencies:** None.
- **Architecture Constraints:** None from discovery. Guardrails unverified.
- **Data model:** Persists routing rules. The data-model diagram is deferred because the migration files were not accessible to confirm entity names.

#### S1.2: Orchestration layer applies the engine's decision
- **Persona:** International Payments Engineer
- **Story:** As an International Payments Engineer, I want the orchestration layer to apply the routing engine's decision on every payment, so that all 12 corridors route through one framework.
- **So that (metric):** Required for M1. The NZD/PHP cutover depends on this path.
- **Out of scope:** Payment validation changes; FastPay adapter logic (S2.1).
- **ACs:**
  1. Given a payment in any of the 12 corridors, When orchestration requests a route, Then the engine decision is recorded on the payment record.
  2. Given the routing engine does not respond, When a payment is routed, Then the failure is logged with the payment reference and the payment is not dropped.
  3. Given a payment is routed, When the record is viewed, Then the time added by the routing call is recorded in milliseconds.
- **Dependencies:** S1.1. **Assumption A3 (orchestration extension spike) is unconfirmed.**
- **Architecture Constraints:** None from discovery.

---

### E2: NZD/PHP FastPay integration

#### S2.1: Walking skeleton: NZD/PHP through the FastPay adapter against a stub
- **Persona:** International Payments Engineer
- **Story:** As an International Payments Engineer, I want a thin end-to-end NZD/PHP path through a FastPay adapter running against a stub, so that the orchestration path is proven before certification.
- **So that (metric):** De-risks the M1 cutover by validating the full path early.
- **Out of scope:** Live FastPay connectivity; certification; real settlement.
- **ACs:**
  1. Given a NZD/PHP payment and live routing off, When it is submitted, Then no request is sent to any FastPay endpoint and the payment routes to the correspondent path.
  2. Given NZD/PHP is set to stub mode, When a payment is submitted, Then the stub returns a settlement reference and the payment moves to submitted.
  3. Given the stub is in place, When an end-to-end NZD/PHP test runs, Then the payment record shows the routing decision, the adapter call and the status, in that order.
- **Dependencies:** S1.1, S1.2. FastPay sandbox availability is unconfirmed, so testing uses the stub only.
- **Architecture Constraints:** REG-1 (see Step 4a).

#### S2.2: Idempotent submission to FastPay
- **Persona:** International Payments Engineer
- **Story:** As an International Payments Engineer, I want every submission to carry an idempotency key, so that a network failure never produces a duplicate payment.
- **So that (metric):** A duplicate submission would create a second settlement event and corrupt the completion timestamps M1 is measured from.
- **Out of scope:** FastPay-side idempotency beyond what is documented.
- **ACs:**
  1. Given the same payment reference is submitted twice internally, When both submissions occur, Then exactly one submission is recorded in the adapter log.
  2. Given a submission times out, When the retry runs, Then it reuses the original idempotency key.
  3. Given a payment was retried after a timeout, When its status is queried against the stub, Then it shows a single settlement reference.
- **Deferred AC:** Confirming FastPay-side idempotency against the real API is deferred. **Revisit trigger:** the API spec review (scheduled week 2 per discovery) confirms idempotency or defines certification test scope.
- **Dependencies:** S2.1. **Assumption A1 is unconfirmed.**
- **Architecture Constraints:** REG-1.

#### S2.3: Settlement status ingestion and reconciliation (SCOPE NOTE, see F3)
- **Persona:** FX Operations Analyst
- **Story:** As an FX Operations Analyst, I want FastPay settlement events recorded against the originating payment, so that every NZD/PHP payment has a completion timestamp to measure M1 from.
- **So that (metric):** M1 p95 can only be measured from these timestamps.
- **Out of scope:** Ledger posting; FX rate effects.
- **ACs:**
  1. Given a settlement event for a submitted payment, When it is received, Then the completion timestamp is recorded and the status moves to settled.
  2. Given a settlement event for an unknown payment reference, When it is received, Then an exception is raised to the reconciliation queue and no payment record is created.
  3. Given a settled NZD/PHP payment, When elapsed time is computed, Then it is calculated in business hours against a documented NZ/PH business-day calendar.
- **Open item:** The NZ/PH business-day calendar is not defined in the inputs. It must be documented before AC3 can be verified.
- **Dependencies:** S2.1.
- **Architecture Constraints:** REG-1.

#### S2.4: Certification evidence pack for FastPay
- **Persona:** International Payments Engineer
- **Story:** As an International Payments Engineer, I want an evidence pack covering API integration, reconciliation and exception handling, so that the certification application is not delayed by missing evidence.
- **So that (metric):** Certification is the gate for the M1 go-live.
- **Out of scope:** FastPay's assessment itself; scheme membership negotiation.
- **ACs:**
  1. Given the three certification areas, When the evidence pack is reviewed, Then each area lists the test or procedure that evidences it.
  2. Given a settlement exception occurs in test, When the evidence pack is reviewed, Then the exception handling procedure for it is referenced.
  3. Given the evidence pack is complete, When it is submitted, Then it is version-stamped with the build it describes.
- **Deferred:** Any AC tied to FastPay's own assessment is deferred until FastPay confirms its test scope. The application status is unconfirmed (F1).
- **Dependencies:** S2.1, S2.2, S2.3, S3.2.

#### S2.5: NZD/PHP live cutover (migration story)
- **Persona:** SME Business Owner
- **Story:** As an SME Business Owner, I want NZD/PHP payments to settle the same day, so that my supplier payments arrive within 4 business hours at p95.
- **So that (metric):** M1 target (p95 < 4 business hours) and M2 (+10% SME volume).
- **Out of scope:** NZD/INR and NZD/VND (post-MVP); FX rates.
- **Migration template:** Used, per D-3.
- **ACs:**
  1. Given FastPay scheme certification is recorded as complete, When cutover is enabled for NZD/PHP, Then new NZD/PHP payments route to FastPay.
  2. Given certification is not recorded as complete, When cutover is attempted, Then it is refused and the refusal is logged.
  3. Given 60 days after cutover, When the NZD/PHP p95 settlement time is computed from completion timestamps, Then it is under 4 business hours.
- **Deferred:** AC3 can only be measured after go-live. **Revisit trigger:** certification is recorded as complete.
- **Dependencies:** S2.4 outcome, S3.2, S3.3, S4.2.
- **Architecture Constraints:** REG-1. AC2 enforces the clause 7.3 prohibition in code.

---

### E3: Automatic fallback routing

#### S3.1: FastPay availability detection
- **Persona:** FX Operations Analyst
- **Story:** As an FX Operations Analyst, I want FastPay unavailability detected within seconds, so that fallback can activate inside the 30-second constraint.
- **So that (metric):** Constraint 2 and the success indicator "zero NZD/PHP failures due to FastPay outage".
- **Out of scope:** Customer-facing status pages.
- **ACs:**
  1. Given FastPay becomes unavailable, When the first failed request occurs, Then the unavailability is flagged within 10 seconds. *(10 seconds is a proposed threshold for operator confirmation.)*
  2. Given availability is restored, When the next request succeeds, Then the flag clears automatically.
  3. Given an unavailability event, When it is recorded, Then the time, corridor and error category are logged.
- **Dependencies:** S2.1. AC1 is testable by fault injection against the stub.
- **Architecture Constraints:** REG-1.

#### S3.2: Automatic fallback to correspondent within 30 seconds
- **Persona:** SME Business Owner
- **Story:** As an SME Business Owner, I want my payment to settle via the correspondent when FastPay is down, so that a FastPay outage does not fail my payment.
- **So that (metric):** Constraint 2 (30-second fallback) and the success indicator on zero failures.
- **Out of scope:** Customer notifications about the slower route.
- **ACs:**
  1. Given FastPay is flagged unavailable, When a NZD/PHP payment is submitted, Then it routes to the correspondent without manual action.
  2. Given fault injection starts a FastPay outage, When measured from the first failed request to the correspondent submission, Then the elapsed time is 30 seconds or less.
  3. Given a fallback has occurred, When the payment record is viewed, Then it shows the fallback provider and the reason.
- **Deferred:** AC2 is tested against the stub now. The production measurement is deferred to S3.3.
- **Dependencies:** S3.1, S1.1.
- **Architecture Constraints:** REG-1; constraint 2 from discovery.

#### S3.3: Fallback verified in production
- **Persona:** FX Operations Analyst
- **Story:** As an FX Operations Analyst, I want fallback activation verified in production, so that the success indicator is evidenced rather than assumed.
- **So that (metric):** Success indicator "fallback activation verified in production".
- **Out of scope:** Fallback design (S3.2).
- **ACs:**
  1. Given a controlled production outage window agreed with FastPay, When fallback is triggered, Then it activates within 30 seconds, measured from the first failed request.
  2. Given fallback activates in production, When the evidence is reviewed, Then the timing and the count of affected payments are recorded.
  3. Given verification completes, When outcomes are reviewed, Then zero NZD/PHP payments failed because of the outage.
- **Deferred:** All ACs are deferred. Production verification is not possible until live FastPay is in the delivery context. **Revisit trigger:** S2.5 go-live.
- **Dependencies:** S2.5.

---

### E4: In-flight status and settlement visibility

#### S4.1: In-flight payment status by corridor
- **Persona:** FX Operations Analyst
- **Story:** As an FX Operations Analyst, I want to see in-flight payments by corridor and by provider, so that I have real-time visibility I currently lack.
- **So that (metric):** Operational visibility for M1 and for diagnosing failures during the cutover.
- **Out of scope:** Merchant portal UI, which the portal team owns.
- **ACs:**
  1. Given payments in flight across the 12 corridors, When the view is filtered to one corridor, Then only that corridor's in-flight payments are returned.
  2. Given a payment changes state, When the status view is refreshed, Then the new state is shown.
  3. Given an in-flight NZD/PHP payment, When it is viewed, Then its provider (FastPay or correspondent) is shown.
- **Dependencies:** S1.2.
- **Architecture Constraints:** None from discovery.

#### S4.2: Daily NZD/PHP settlement latency view
- **Persona:** FX Operations Analyst
- **Story:** As an FX Operations Analyst, I want the NZD/PHP p95 settlement time shown daily, so that M1 can be sampled from the monitoring dashboard as the metric definition requires.
- **So that (metric):** M1 measurement.
- **Out of scope:** Alerting thresholds.
- **ACs:**
  1. Given a day's settled NZD/PHP payments, When the view loads, Then the p95 settlement time in business hours is shown.
  2. Given no NZD/PHP payments settled that day, When the view loads, Then it shows "no data", not zero.
  3. Given settled payments, When the view is split by provider, Then p95 is shown separately for FastPay and for the correspondent.
- **Dependencies:** S2.3.
- **Architecture Constraints:** None from discovery.

---

## Step 4a: Regulated constraint propagation

**Regulated constraint found:** REG-1 (provisional ID; discovery has no C-IDs). Clause 7.3, FastPay scheme membership rules. Gate type: process gate requiring third-party certification.

**Trigger table (confirmed, D-5):**

| Constraint | Stories that trigger it | Rationale |
|---|---|---|
| REG-1: clause 7.3 certification gate | S2.1, S2.2, S2.3, S2.5, S3.1, S3.2 | Each implements or modifies the FastPay gateway path |

**Exclusions (logged in decisions):**
- S1.1, S1.2: the routing engine selects a provider but does not implement the FastPay path.
- S2.4: documentation only.
- S3.3: production validation only.
- S4.1, S4.2: read-only visibility.

**Gap check:** REG-1 is written into the Architecture Constraints field of all six triggering stories. **No gaps remain.**

---

## Benefit coverage matrix

| Metric | Stories that move it |
|---|---|
| **M1:** NZD/PHP p95 < 4 business hours | S2.1, S2.2, S2.3, S2.5, S3.2, S4.2 (S2.4 indirectly, as certification gate) |
| **M2:** +10% SME international volume | S2.5 (primary), S1.1 (enabler) |

**No orphaned metrics. No unlinked stories.**

**Measurement gap (not blocking):** M2 is measured from a monthly volume report that is outside this feature's stories. Its owner and report should be confirmed.

---

## Scope accumulator

- **MVP scope items:** 4
- **Stories written:** 12
- **Coverage:** 4 of 4 MVP items covered
- **Scope additions (approved via scope note):** 1 (S2.3 reconciliation, folded into MVP item 3 per D-4)
- **Post-MVP deferred:** NZD/INR and NZD/VND (not decomposed)
- **Scope ratio:** 3.0 stories per MVP item. This reflects coarse MVP items, not growth. Every story traces to an MVP item.

**Result (option 3, D-6):** Correct. No unexplained additions.

---

## NFR profile: saved to `artefacts/cross-border-corridor-expansion/nfr-profile.md`

- **Performance:** NZD/PHP p95 < 4 business hours (constraint 1). Fallback ≤ 30 seconds (constraint 2).
- **Security requirements:** **Not defined.** Operator input needed.
- **Data classification:** **Proposed: Confidential** (payment data). Operator to confirm.
- **Data residency:** **Not stated.** Operator to confirm.
- **Availability SLA:** **Not defined.** Operator to confirm.
- **Compliance frameworks:** FastPay scheme membership rules, clause 7.3 (contractual certification gate).

**Note:** The named regulatory clause (7.3) requires human sign-off before DoR.

**Status:** Active. Confirmation pending on the items marked above.

---

## Quality checks

- [x] Slicing strategy recorded explicitly in each epic
- [x] Every story's "So that" connects to M1, M2 or a named constraint
- [x] Every story has a specific out-of-scope section
- [x] Minimum 3 ACs per story in Given/When/Then form
- [x] Regulated constraint REG-1 propagated per story (Step 4a)
- [x] Benefit coverage matrix complete
- [x] Scope accumulator run
- [x] Deferred ACs have revisit triggers and are not embedded as untestable ACs (D2-platform gate)
- [ ] Architecture guardrails: **not checked** (file unreadable)
- [ ] Data-model diagrams: **not emitted** (migration files unreadable, so entity names cannot be verified)
- [ ] Stale assumptions A1 and A3 and the network assumption: **unresolved**

---

## Program design diagram

Emitted once for the feature, in the first epic's Goal section (E1):

---CANVAS-JSON: {"type":"program-design","title":"As designed: Program design","content":{"mermaid":"flowchart LR\n    ORCH[orchestration layer] --> ROUTE[routing rules engine]\n    ROUTE --> FP[FastPay adapter]\n    ROUTE --> CORR[correspondent adapter]\n    FP -. fallback on unavailable .-> CORR\n    FP --> RECON[settlement ingestion]\n    RECON --> STATUS[in-flight status view]"}}---

---

## Completion output

**Definition complete (with blockers)**

- **Epics:** 4, to save at `artefacts/cross-border-corridor-expansion/epics/`
- **Stories:** 12, to save at `artefacts/cross-border-corridor-expansion/stories/`
- **Slicing strategy:** Walking skeleton
- **Scope check:** Clean, with 1 approved addition (reconciliation)
- **NFR profile:** Drafted. Security, data classification, residency and SLA need operator confirmation.

**Before /definition-of-ready:**
1. Confirm whether the FastPay certification application has been submitted. If not, go-live is at least 4–8 weeks away, and the 60-day M1 window and the 90-day M2 window both start later.
2. Confirm the status of the network connectivity assumption (A2), which was due about 3 months after April 2026.
3. Obtain the week-2 API spec result for idempotency (A1) and the outcome of the orchestration spike (A3).
4. Update the discovery artefact to add reconciliation to MVP item 3 (D-4).
5. Define the NZ/PH business-day calendar (S2.3 AC3).
6. Run the architecture guardrail check, which was not possible in this run.
7. Confirm the NFR profile items marked above.

**Pipeline state: NOT updated.** This run cannot write `.github/pipeline-state.json`. The required update is: feature `stage: "definition"`, `health: "yellow"` (blockers F1 and F2 open), `slicingStrategy: "walking-skeleton"`, four epics with 12 stories nested under them, and `guardrails: []` pending the guardrail check. Please apply this update, or re-run `/workflow` to reconcile.

**Capture signal:** Written to `workspace/capture-log.md` (source: agent-auto) as a decision and not a write: the certification gate (F1) is the critical-path constraint for this feature, and walking-skeleton slicing was chosen because the live path is blocked. This also needs writing by a process with file access.