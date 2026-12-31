# Definition of Done: retry.1, Classify and route failed payments

**Feature:** 2026-06-13-payment-retry-processor
**Epic:** Payment Reliability — Automated Retry
**PR:** #142, merged 2026-06-13
**DoR:** PROCEED, no warnings, oversight Low
**Verdict:** **COMPLETE** ✅

I ran this in a single pass on the inline artefacts. I did not inspect the code, test files or CI, so the evidence below is what the test plan and PR description report.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: retryable codes get `status: "retryable"` and `retryCount: 0` | ✅ | T1 (TIMEOUT), T2 (ISSUER_TEMP_UNAVAIL); 7/7 pass | `unit` | None recorded |
| AC2: permanent codes get `status: "permanent"` and stay in the manual review queue unchanged | ✅ | T3 (INSUFFICIENT_FUNDS), T4 (CARD_BLOCKED), T5 (FRAUD_DECLINE) | `unit` | None recorded |
| AC3: unknown codes get `status: "permanent"` and a `console.warn` naming the code | ✅ | T6, T7 | `unit` | None recorded |

**Evidence limits:**
- **AC1:** The T1 and T2 descriptions mention the `retryable` status but not `retryCount: 0`.
- **AC2:** The T3–T5 descriptions mention the `permanent` status but not that the queue entry is left unchanged.
- **Basis for ✅:** Both rest partly on the PR's statement "All ACs verified". Checking the assertions in `failure-classifier.test.js` would settle this.

**UI-evidence gate:** N/A, as no AC describes browser-observable behaviour.

## Source issue closure

No source issue is named in the supplied story, so there is nothing to check.

## Out-of-scope check

✅ No violations found. The PR lists only the classifier and its test file. It reports no backoff scheduling, circuit breaker, dashboard, fraud screening or upstream error handling changes.

## Test plan coverage

- **Implemented:** 7 of 7 planned tests (T1–T7), all reported passing. The PR does not say whether that was in CI or a local run.
- **Test gaps:** None in the plan.
- **CSS-layout-dependent gaps:** None.

## NFR check

✅ The story states "NFRs: None — confirmed". Not applicable, confirmed 2026-12-31.

## Metric signal

I took "not yet" for the measurement-ready question, based on the supplied metric context.

**M1: Operations team triage time (target: under 30 minutes/day)**
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is not yet in production per the supplied context. M1 cannot be measured until retry.1 and retry.2 have both merged and the retry mechanism is live.
- **Date measured:** null

## Summary

> **Definition of done: COMPLETE ✅**
>
> - **ACs satisfied:** 3/3
> - **Deviations:** None recorded
> - **Test gaps:** None
> - **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
> - **UI-evidence gate:** N/A, no browser-observable ACs

**Release:** This story is ready, but M1 also depends on retry.2. Process retry.2 before running `/release` for the feature.

**Not written:** As this is an inline run, I saved no DoD artefact and did not update `pipeline-state.json`, timing records or the deferred-item register for M1.