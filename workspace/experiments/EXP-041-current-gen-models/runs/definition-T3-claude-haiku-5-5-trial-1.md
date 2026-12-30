**Note:** The `/definition` command isn't available in this session, so I can't run the skill's workflow or save artefacts to `artefacts/`. Below is a manual decomposition of the discovery, written to the skill's discipline (personas, metric links, ACs, out-of-scope, dependencies). Treat it as a draft for review.

## Pre-decomposition checks

**Entry conditions:** Discovery is Approved, and the benefit-metric artefact has two metrics with targets (M1, M2). Both pass.

**Decisions needed before this is final:**

1. **Slicing strategy.** I'm proposing **risk-first**, because the FastPay certification gate (4–8 weeks, contractual) and the unconfirmed idempotency assumption are the largest risks. Confirm or choose another strategy.
2. **Certification status.** The discovery was approved 2026-04-12, and today is 2026-12-30. If certification was applied for in April, it may already be complete or stalled. Confirm the current status before sequencing E4.
3. **Idempotency and network assumptions.** The API spec review was scheduled for week 2 and is probably resolved by now. Confirm the outcome. S1.2 is blocked until it is.
4. **Metric M2 has no story.** Volume growth is an outcome of M1 and is measured in 90-day windows. No story moves it directly. I've linked E4 stories to M2 indirectly. Confirm that is acceptable, or accept a metric gap.
5. **"Unavailable" is undefined.** S4.2 needs a threshold (e.g. N consecutive timeouts, or a health-check failure) before its ACs can be tested.

## Regulated constraint: FastPay certification (clause 7.3)

This is a process gate. No live NZD/PHP volume may route through FastPay until certification passes, regardless of technical readiness.

| Constraint | Triggering stories | Rationale |
|---|---|---|
| FastPay scheme certification, clause 7.3 | S1.2, S1.3, S1.4, S4.1, S4.2 | Each changes behaviour on the FastPay gateway or routes live volume through it |

**Platform-availability gate:** FastPay production endpoints and the certification team are external. Any AC that needs live FastPay behaviour is deferred to a sandbox or to post-certification. The sandbox's availability is unconfirmed. A SCOPE entry should be logged in `decisions.md` once you confirm this.

---

## Epic structure (risk-first)

- **E1: FastPay integration and certification readiness.** 4 stories. Must complete before E4 can go live.
- **E2: Corridor routing rules engine.** 2 stories. Replaces static config for all 12 corridors.
- **E3: Real-time in-flight status per corridor.** 2 stories.
- **E4: NZD/PHP via FastPay with automatic fallback.** 3 stories. Behind a feature flag, off until certification is recorded.

---

### E1: FastPay integration and certification readiness

**S1.1 — Submit certification application and record outcome**
- **Persona:** International Payments Engineer
- **So that:** NZD/PHP can go live under clause 7.3 and M1 becomes achievable.
- **ACs:**
  1. Given the integration is ready for review, when the application is submitted, then the submission reference is recorded against the feature.
  2. Given certification is pending, when NZD/PHP routing is evaluated, then FastPay routing stays disabled.
  3. Given an outcome is received, when it is recorded, then the feature flag changes only on a recorded pass.
- **Out of scope:** Preparing the certification evidence pack beyond the integration artefacts.
- **Architecture constraints:** FastPay clause 7.3.
- **Note:** Process story. The FastPay certification team is external (platform gate applies).

**S1.2 — Idempotent FastPay payment submission**
- **Persona:** International Payments Engineer
- **So that:** Network failures can't create duplicate NZD/PHP payments, which protects M1 and customer trust.
- **ACs:**
  1. Given a submission times out, when it is retried with the same idempotency key, then FastPay returns the original result and no second payment is created.
  2. Given two different payments, when submitted, then each uses a unique key and neither is deduplicated against the other.
  3. Given a submission returns a definitive failure, when retried, then the retry is recorded and the payment is not duplicated.
- **Out of scope:** Retry policies for other corridors.
- **Dependencies:** API spec review outcome (assumption). Blocked until confirmed.
- **Architecture constraints:** FastPay clause 7.3.

**S1.3 — FastPay settlement reconciliation**
- **Persona:** FX Operations Analyst
- **So that:** M1 can be measured from reconciled completion timestamps, not unverified ones.
- **ACs:**
  1. Given a FastPay-settled payment, when reconciliation runs, then a matching record exists within the reconciliation window.
  2. Given a mismatch, when reconciliation runs, then an exception is raised to the FX Ops queue.
  3. Given a completed run, when reviewed, then no unmatched records remain without an exception.
- **Out of scope:** Reconciliation for correspondent-routed payments.
- **Architecture constraints:** FastPay clause 7.3 (reconciliation procedure is part of certification scope).

**S1.4 — FastPay exception handling**
- **Persona:** FX Operations Analyst
- **So that:** Operators can resolve FastPay exceptions without waiting on engineering.
- **ACs:**
  1. Given a FastPay rejection, when it occurs, then the payment is marked with a reason code and routed to the exception queue.
  2. Given an exception, when an analyst acts on it, then the outcome is recorded against the payment.
  3. Given an exception type outside certification scope, when it occurs, then it is logged without changing payment state.
- **Architecture constraints:** FastPay clause 7.3 (exception handling is part of certification scope).

---

### E2: Corridor routing rules engine

**S2.1 — Programmatic routing rules engine**
- **Persona:** International Payments Engineer
- **So that:** Corridor routing changes no longer need deployment windows, so new corridors and fallbacks can be configured faster (indirect link to M2).
- **ACs:**
  1. Given a routing rule is created, when it is saved, then it is evaluated for subsequent payments without a deployment.
  2. Given an invalid rule, when saved, then it is rejected with a reason and the previous rule stays active.
  3. Given a payment, when routed, then the matching rule is recorded on the payment.
- **Out of scope:** Rate calculation (FX rate engine is out of scope).
- **Note:** Enabling story. Metric linkage is indirect. See decision 4.

**S2.2 — Migrate all 12 corridors from static configuration**
- **Persona:** International Payments Engineer
- **So that:** All 12 corridors run on one routing mechanism, with no parallel static config to maintain.
- **ACs:**
  1. Given the static configuration for each corridor, when migrated, then the routing outcome for a test payment set is identical to the static configuration.
  2. Given migration is complete, when the static configuration is checked, then no corridor depends on it.
  3. Given a corridor fails to migrate, when detected, then it stays on static config and the failure is logged.
- **Dependencies:** S2.1.

---

### E3: Real-time in-flight status per corridor

**S3.1 — Per-corridor in-flight payment status**
- **Persona:** FX Operations Analyst
- **So that:** Analysts can see in-flight payments per corridor and spot NZD/PHP delays before they breach M1.
- **ACs:**
  1. Given payments in flight on a corridor, when the view is opened, then each payment shows its current state and corridor.
  2. Given a payment changes state, when the change occurs, then the view reflects it within the agreed refresh interval.
  3. Given a corridor with no in-flight payments, when viewed, then it shows zero rather than an error.
- **Out of scope:** Merchant portal visibility (portal team owns it).
- **Dependencies:** S1.3 (state from reconciled data).

**S3.2 — Status updates for correspondent-routed payments**
- **Persona:** FX Operations Analyst
- **So that:** The per-corridor view covers fallback payments too, so the picture is complete during a FastPay outage.
- **ACs:**
  1. Given a correspondent-routed payment, when its state changes, then the change appears in the corridor view.
  2. Given a payment was routed by fallback, when viewed, then it is marked as fallback.
  3. Given a correspondent status update is missing, when the timeout passes, then the payment is flagged as stale.
- **Dependencies:** S3.1.

---

### E4: NZD/PHP via FastPay with automatic fallback

**S4.1 — Route NZD/PHP through FastPay behind a feature flag**
- **Persona:** SME Business Owner
- **So that:** Payments settle in under 4 business hours at p95 instead of 3 days (M1).
- **ACs:**
  1. Given certification is not recorded, when a NZD/PHP payment is submitted, then it is not routed through FastPay.
  2. Given certification is recorded and the flag is on, when a NZD/PHP payment is submitted, then it is routed through FastPay.
  3. Given the flag is turned off, when a payment is submitted, then routing returns to correspondent without a deployment.
- **Out of scope:** NZD/INR and NZD/VND (post-MVP).
- **Dependencies:** S1.1 (certification outcome), S1.2, S1.3, S1.4, S2.1.
- **Architecture constraints:** FastPay clause 7.3.
- **Platform gate:** AC1 and AC2 are testable in a sandbox. The 4-hour settlement target (M1) is verified in production only.

**S4.2 — Automatic fallback to correspondent within 30 seconds**
- **Persona:** SME Business Owner
- **So that:** A FastPay outage doesn't stop or delay NZD/PHP payments (zero failures due to outage).
- **ACs:**
  1. Given FastPay becomes unavailable, when a payment is submitted, then it is routed to the correspondent within 30 seconds of the failure.
  2. Given fallback has activated, when the payment is recorded, then it shows the correspondent path and the fallback reason.
  3. Given FastPay recovers, when new payments are submitted, then routing returns to FastPay.
- **Out of scope:** Fallback for other corridors (MVP is NZD/PHP only).
- **Dependencies:** S2.1, S4.1.
- **Architecture constraints:** FastPay clause 7.3. Constraint 2 (30-second activation).
- **Open:** "Unavailable" needs a defined threshold (decision 5).

**S4.3 — Daily NZD/PHP settlement latency measurement**
- **Persona:** FX Operations Analyst
- **So that:** M1 (p95 < 4 business hours) is measured daily from completion timestamps.
- **ACs:**
  1. Given a day's completed NZD/PHP payments, when the daily run completes, then a p95 settlement latency is recorded.
  2. Given the p95 exceeds 4 business hours, when detected, then an alert is raised to FX Ops.
  3. Given no completed payments in a day, when the run completes, then the day is recorded as no data rather than zero.
- **Dependencies:** S1.3, S4.1.

---

## Metric coverage matrix

| Metric | Stories that move it |
|---|---|
| M1: NZD/PHP settlement latency | S1.1, S1.2, S1.3, S4.1, S4.3 |
| M2: SME payment volume +10% | Indirect only: S4.1, S4.2 (decision 4) |

## Scope accumulator

- **MVP items:** 4. All covered: item 1 by E2, item 2 by E3, item 3 by E1 and E4, item 4 by S4.2.
- **Stories:** 11.
- **Ratio:** 2.75. This is above the 1.5 drift threshold, but the MVP items are coarse, so the ratio overstates growth. Note this in the accumulator.
- **Scope additions to record as scope notes:**
  - **S1.1 and S1.4**: certification is implied by the background and constraints, not listed as an MVP item.
  - **S3.2**: reasonable, but it extends item 2 to correspondent payments.
- **Post-MVP deferrals:** none explicitly listed beyond the out-of-scope items.

## Still to do

- Confirm slicing strategy, certification status, idempotency outcome, M2 linkage, and the "unavailable" threshold.
- Record the platform-gate SCOPE entry and the scope notes in `decisions.md`.
- Write these as artefact files once `/definition` (or equivalent) is available. I can't write them from this session.