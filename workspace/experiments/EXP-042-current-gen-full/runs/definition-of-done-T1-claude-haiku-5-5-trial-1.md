# Definition of Done: ham.9 (Payment status webhook delivery)

**Verdict: INCOMPLETE ❌**

Run in eval mode from the inline bundle. Artefacts were not saved and `pipeline-state.json` was not updated. Story stays `releaseReady: false`, `health: "amber"`, with the blocker set to the AC4 gap.

**Story:** Payment status webhook delivery (ham.9), Feature: Hamilton Core Banking, Webhook Notifications, Epic: Notification and Reporting
**PR:** #214, merged 2026-05-14
**ACs to check:** 4
**Tests from plan:** 5 (T1–T5), with no load test

---

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: settled → HTTPS POST within 500ms, body and HMAC header | ⚠️ Partial | T1 (POST on settled) and T2 (HMAC valid) cover the payload and signature. Nothing evidences the 500ms bound. The plan does not say T1 or T2 measure latency. The claim is about delivery to a subscriber, but no live subscriber receipt was observed. | `unit` / `integration-real-code` |
| AC2: 3 retries with 1s/2s/4s backoff, then dead-letter | ✅ | T3 (dead-letter entry after third failure) and T4 (spy confirms 1s/2s/4s). | `unit` |
| AC3: filtered subscriber does not receive non-matching status | ✅ | T5. | `unit` |
| AC4: P99 ≤ 500ms under 100 concurrent transitions | ❌ Not satisfied | No test. The plan lists no tests for AC4. The load test was never implemented. | None |

**AC1 follow-up:** The 500ms bound needs a timing assertion. Real-subscriber delivery needs a live check, or the gap must be recorded as a RISK-ACCEPT.

**AC4 decision (non-interactive, recommended option 1):** Create a follow-up story to implement the load test against the integration environment and measure P99 latency. Do not accept this gap as RISK-ACCEPT, because the performance SLA is an externally visible commitment.

## Out-of-scope check

No violation found in the PR description. The PR does not mention a persistent registry, historical replay, or subscriber-side signature verification. Evidence is limited to the PR description, so a code check would confirm this.

## Test plan coverage

- **GAP-1 (HIGH RISK, AC4):** Open. It was deferred before DoR and was not RISK-ACCEPTed in `/decisions`.
- **Decision (non-interactive, recommended option 2):** Create a follow-up to implement the load test. Do not log RISK-ACCEPT, because a HIGH-risk performance gap needs an explicit operator decision.
- **Deviation:** The DoR acknowledged W1 on the basis that the load test would be added before DoD. It was not added, so the commitment was not met.
- **CSS-layout-dependent gaps:** None. `layoutGapsAtMerge: false`.

## NFR check

- The NFR profile states "None, reviewed 2026-05-09". AC4 nonetheless sets a P99 latency target, so the NFR profile is inconsistent with the ACs. Record the latency target as an unevidenced NFR.
- **Status:** ⚠️ Not evidenced (performance target, AC4). Update the NFR profile to add the latency NFR.

## UI-evidence gate

N/A. No browser-observable ACs.

## Metric signal

No metric context was included in the bundle, so Step 6 cannot be assessed. No signal is recorded. Obtain the feature's metric context and assess it in a follow-up.

## Source issue closure

Not checked. No `sourceIssue` was supplied.

---

## Completion output

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 2/4 (AC1 partial, AC4 not satisfied)
> Deviations: 2 recorded (AC4 load test not implemented despite DoR warning W1; AC1 latency bound unevidenced)
> Test gaps: 1 (GAP-1, HIGH RISK, open)
> Verification strength: 3 unit / integration-real-code, 0 live-verified, 0 production-observed
> UI-evidence gate: N/A, no browser-observable ACs
>
> **Follow-up actions:**
> 1. Create a follow-up story to implement the AC4 load test (P99 ≤ 500ms, 100 concurrent transitions, integration environment) and close GAP-1.
> 2. Add a timing assertion for the 500ms bound in AC1 (T1 or T2), or record it as a RISK-ACCEPT.
> 3. Add the latency NFR to the NFR profile and reconcile it with AC4.
> 4. Obtain the feature metric context and run the Step 6 metric assessment.
> 5. Consider a live check of real-subscriber delivery for AC1, or record it as a RISK-ACCEPT.

Do not run `/release` until follow-ups 1 and 2 are resolved.