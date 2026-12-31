# Definition of Done: retry.1, Classify and route failed payments

**Verdict: COMPLETE WITH DEVIATIONS**

I have no tools in this run, so I could not run `gh`, the gate scripts, or the state writes. The artefact below is complete, but the pending actions in the last section still need to be run.

## Story and PR

- **Story:** retry.1, Classify and route failed payments
- **Feature:** 2026-06-13-payment-retry-processor
- **Epic:** Payment Reliability: Automated Retry
- **PR:** #142, merged 2026-06-13
- **DoD date:** 2026-12-31
- **ACs to check:** 3
- **Tests from plan:** 7 (T1–T7)

## Source issue closure

Not checked. The story artefact includes no source issue reference, and I could not run `scripts/check-source-issue-closure.js`.

## AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | Retryable codes → `status: "retryable"`, `retryCount: 0` | T1 (TIMEOUT), T2 (ISSUER_TEMP_UNAVAIL) assert `retryable` | `unit` | ⚠️ Status verified. `retryCount: 0` is not asserted by any listed test. |
| AC2 | Permanent codes → `status: "permanent"`, stays in manual review queue unchanged | T3–T5 assert `permanent` | `unit` | ⚠️ Status verified. "Remains in manual review queue unchanged" is not asserted by any listed test. |
| AC3 | Unknown code → `status: "permanent"` and `console.warn` with the code | T6 (permanent), T7 (console.warn with code) | `unit` | ✅ |

The PR description says "All ACs verified", but the listed tests do not cover the `retryCount` and queue-unchanged clauses. I am recording that gap rather than accepting the PR's claim.

**Verification-strength note:** The classifier is pure logic, so `unit` tests are an appropriate tier here. No AC describes browser-observable behaviour, so the UI-evidence gate does not apply.

## AC not satisfied: decision

Two AC clauses are not evidenced by the listed tests. The code may well satisfy them. The gap is in the evidence, not a proven failure. I took option 1:

**Create a follow-up story** to add assertions for:
- AC1: `retryCount === 0` on retryable classification
- AC2: the permanent payment remains in the manual review queue with no change to its state

## Out-of-scope check

No violation found. The PR touches only the classifier and its tests. Exponential backoff, circuit breaker, dashboard, fraud screening, and upstream error handling are not referenced.

## Test plan coverage

- All 7 planned tests are implemented and reported passing (7/7).
- No test plan gaps.
- No `CSS-layout-dependent` gaps, so the layout audit does not apply. `layoutGapsAtMerge: false`.

## NFR check

- No NFRs were defined: "NFRs: None — confirmed."
- No NFR profile or guardrails data was supplied.
- Result: **No NFRs defined**, confirmed not applicable at 2026-12-31.

## Metric signal

**M1: Operations team triage time (target under 30 minutes/day)**
- **Measurement-ready gate:** Not yet. Triage-time reduction depends on the full retry pipeline (retry.1 plus retry.2), and the feature is not yet in production.
- **Signal:** `not-yet-measured`
- **Evidence note:** retry.1 ships classification only. Triage-time impact cannot be observed until retry.2 merges and the retry mechanism is live.
- **Date measured:** null

## Completion summary

- **Definition of done:** COMPLETE WITH DEVIATIONS
- **ACs satisfied:** 1 of 3 fully evidenced, 2 partially evidenced
- **Deviations:** 2 (AC1 `retryCount` assertion missing; AC2 queue-unchanged assertion missing)
- **Test gaps:** None in the plan. Two evidence gaps against ACs, recorded above.
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A (no browser-observable ACs)
- **Layout gaps at merge:** false
- **Releasable:** No, not until the follow-up closes the two evidence gaps and the feature completes.

**Follow-up actions**
1. Create a follow-up story to assert `retryCount === 0` for retryable payments (AC1) and to verify that permanent payments remain unchanged in the manual review queue (AC2).
2. Re-run `/definition-of-done` for retry.1 once the follow-up's tests pass, to upgrade AC1 and AC2 to ✅.
3. M1 stays `not-yet-measured` until retry.2 is merged and the retry mechanism is live in production.

## Pending actions (not executed in this run)

These must be run from the project repository root:

1. **Save the artefact** to `artefacts/2026-06-13-payment-retry-processor/dod/retry-1-dod.md`. The story slug `retry-1` is my inference, so confirm it matches the repo convention.
2. **Update the story state** with the gate command:
   `node bin/skills gate-advance 2026-06-13-payment-retry-processor retry.1 definition-of-done artefacts/2026-06-13-payment-retry-processor/dod/retry-1-dod.md dodStatus=complete prStatus=merged health=amber releaseReady=false layoutGapsAtMerge=false`
   Health is set to `amber` because of the deviations, and `releaseReady` is `false`. Note the `blocker` field: "AC1 retryCount and AC2 queue-unchanged not evidenced by tests; follow-up required."
3. **Update the metric M1** in `pipeline-state.json`: `signal: "not-yet-measured"`, `evidence` set to the note above, `lastMeasured: null`.
4. **Register the deferral** for the unmeasured metric:
   `node scripts/register-deferral.js --hook unmeasured-benefit-metric --metric "M1 - operations team triage time" --evidence "retry.1 ships classification only; triage-time impact not observable until retry.2 merges and retry mechanism is live" --feature 2026-06-13-payment-retry-processor --story retry.1`
5. **Append the timing record** via `appendTimingRecord({skill: "definition-of-done", featureSlug: "2026-06-13-payment-retry-processor", storySlug: "retry.1", stage: "definition-of-done", startedAt})`.
6. **Feature-completion check skipped.** Not every story in the feature is DoD-complete (retry.2 is not shown as merged), so the `/trace` prompt and `/release` prompt do not apply yet.

Pipeline state is not updated in this run, so the "Pipeline state updated ✅" confirmation cannot be given. Run the commands above to complete the state update.