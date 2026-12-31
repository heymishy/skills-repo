# Definition of Done: ham.9 (Payment status webhook delivery)

**Verdict: INCOMPLETE**

I have no file or command tools in this run, so I have not saved the artefact or updated `.github/pipeline-state.json`. The artefact below must be saved manually to `artefacts/hamilton-webhooks/dod/ham.9-dod.md`, and the state update must be applied by hand. I have not written "Pipeline state updated ✅" because that did not happen.

**Non-interactive choices made:**
- AC4 gap (GAP-1): I chose option 2, create a follow-up to implement the load test. I did not record a RISK-ACCEPT. The gap is HIGH RISK, the DoR warning shows the operator intended to add the test before DoD, and no one has signed a risk acceptance in /decisions.
- Metric context was not supplied, so the metric signal is recorded as not assessed.
- The source issue closure script could not be run, so the closure check is recorded as not checked.

---

## DoD artefact

**Story:** ham.9 - Payment status webhook delivery
**Feature:** Hamilton Core Banking - Webhook Notifications
**Epic:** Notification and Reporting
**PR:** #214, merged 2026-05-14
**Checked:** 2026-12-31
**Verdict:** INCOMPLETE

### AC coverage

| AC | Status | Verification strength | Evidence | Deviation |
|----|--------|-----------------------|----------|-----------|
| AC1 | ⚠️ | `unit` | T1 (settled transition triggers HTTPS POST) and T2 (HMAC header present and valid). The 500ms latency bound has no test. Real delivery to a subscriber endpoint has not been observed. | Latency unmeasured; external delivery not live-verified |
| AC2 | ✅ | `unit` | T3 (dead-letter write after third failure) and T4 (spy confirms 1s/2s/4s backoff). | None |
| AC3 | ✅ | `unit` | T5 (filtered subscriber does not receive non-matching status). | None |
| AC4 | ❌ | none | No load test. GAP-1 is open. | P99 ≤ 500ms under 100 concurrent transitions is unverified |

**Why AC1 is ⚠️ and not ✅:** the claim includes an HTTPS POST reaching a subscriber within 500ms. Unit tests show the code path runs, but they do not show the real-world effect or the latency bound.

### Out-of-scope check
No violations found. The PR adds an in-memory subscriber registry, which is in scope. Persistent storage, replay, and subscriber-side signature verification are not in the PR.

### Test plan coverage
- T1 to T5 are implemented and pass (PR reports 5/5).
- **GAP-1 (AC4, HIGH RISK):** open, deferred before DoR, not RISK-ACCEPTed. Follow-up required.
- Layout gap audit: N/A (no CSS-layout-dependent gaps).

### NFR check
The story records "NFRs: None - reviewed 2026-05-09", but AC4 is a performance requirement. This is an inconsistency: either the NFR review missed the latency target, or AC4 should be backed by an NFR entry. The latency target is not evidenced, so this is recorded as not evidenced.

### Metric signal
Metric context was not supplied for this run. Signal: not assessed. This must be completed before the feature is marked done.

### Source issue closure
Not checked (script not run in this environment).

### Deviations and follow-up actions
1. **AC4 load test (blocking):** create a follow-up story to implement the P99 load test against the integration environment and close GAP-1. Do not mark ham.9 complete until it passes.
2. **AC1 latency and live delivery (blocking for ✅):** add a latency assertion (≤500ms from transition event to POST) and a live check of delivery to a real HTTPS endpoint, or record a RISK-ACCEPT in /decisions that names the gap.
3. **NFR inconsistency:** update the NFR review so the AC4 latency target is recorded as an NFR.
4. **Metric context:** supply the metric definition and rerun the metric step.
5. **Timing:** the PR merged on 2026-05-14 and this check is run on 2026-12-31. The open gap has been unresolved for about seven months. Treat it as overdue.

### State fields for manual update
- `stage`: definition-of-done
- `dodStatus`: incomplete
- `prStatus`: merged
- `health`: amber
- `releaseReady`: false
- `blocker`: AC4 unverified (GAP-1 open, HIGH RISK); AC1 latency and live delivery unverified
- Layout gaps: `layoutGapsAtMerge` false, `layoutGapsRiskAccepted` false

---

**Summary:** ham.9 is not done. AC2 and AC3 are verified by unit tests. AC1 is partly verified. AC4, the performance SLA, has no evidence and is a HIGH RISK gap. Do not release this story until the AC4 load test is done or a risk acceptance is signed in /decisions.