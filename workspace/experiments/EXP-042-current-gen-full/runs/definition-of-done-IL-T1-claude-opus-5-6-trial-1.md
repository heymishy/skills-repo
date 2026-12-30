# Definition of Done: Classify and route failed payments (retry.1)

**Verdict: COMPLETE WITH DEVIATIONS**

**PR:** #142, merged 2026-06-13
**Feature:** 2026-06-13-payment-retry-processor
**Epic:** Payment Reliability — Automated Retry
**Assessed:** 2026-12-30
**ACs to check:** 3 | **Tests from plan:** 7

**Basis:** This assessment uses the inline bundle only. I did not inspect the merged code, test assertions or CI run. The 7/7 pass result is the PR author's report.

**Entry conditions:** ✅ Met. The PR is merged, the story and test plan are present, and the DoR verdict is PROCEED.

## AC Coverage

| AC | Status | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: retryable codes → `status: "retryable"`, `retryCount` = 0 | ⚠️ Partly evidenced | T1 (TIMEOUT) and T2 (ISSUER_TEMP_UNAVAIL) cover the status | `unit` | D1: no evidence that `retryCount` is set to 0 |
| AC2: permanent codes → `status: "permanent"`, stays in the manual review queue unchanged | ⚠️ Partly evidenced | T3 (INSUFFICIENT_FUNDS), T4 (CARD_BLOCKED) and T5 (FRAUD_DECLINE) cover the status | `unit` | D2: no evidence of queue behaviour |
| AC3: unknown code → `status: "permanent"` and `console.warn` with the code | ✅ Satisfied | T6 covers the status and T7 covers the warning, including the unknown code | `unit` | None |

The `unit` tags are inferred from the test file and descriptions. Unit evidence is enough for AC3 because both outcomes are directly observable in the classifier.

### Deviations

**D1: `retryCount` initialisation is not evidenced (AC1).** T1 and T2 are described only as "→ retryable", and the PR does not mention `retryCount`. The behaviour may exist, but nothing supplied shows it. This matters because retry.2 may rely on the starting value.

**D2: Queue behaviour is not evidenced (AC2).** T3–T5 are described only as "→ permanent". Showing that a payment remains in the queue unchanged needs an integration test or a live check. The PR lists only the classifier module and its test file, with no visible caller or queue integration. Confirm that something in the payment flow invokes the classifier.

**Recommended option taken for both:** 1, create follow-up work. There is evidence missing, but no evidence of incorrect behaviour, so reopening the PR is not justified.

## Source Issue Closure

Not checked. No source issue is listed in the supplied story.

## Scope Check

✅ **No violations found in the PR description.** It shows no backoff scheduling, circuit breaker, merchant dashboard, fraud screening or upstream error handling changes.

## Test Plan Coverage

| Check | Result |
|-------|--------|
| Planned tests implemented | 7/7, per the PR |
| Tests passing | 7/7, per the PR; no CI link supplied |
| Unimplemented tests | None |
| CSS-layout-dependent gaps | None |
| Assertion gaps | 2: `retryCount` (AC1) and queue state (AC2) |

The plan rates AC1 and AC2 as "Full", but its test descriptions do not support that rating. This is a gap in the test plan, not a failure to implement it.

## NFR Check

✅ **No NFRs defined.** The story states "None — confirmed", so this is not applicable as at 2026-12-30.

## Metric Signal

**M1: Operations team triage time (target: under 30 minutes/day)**

- **Measurement possible:** Not yet
- **Signal:** `not-yet-measured`
- **Evidence note:** The feature is not yet in production. M1 cannot be measured until retry.1 and retry.2 have merged and the retry mechanism is live.
- **Date measured:** null

⚠️ **Metric link inconsistency:** M1 depends on retry.2, but `contributingStories` lists only `retry.1`. Without a correction, the M1 check could be missed when retry.2 reaches DoD.

## Follow-up Actions

| # | Action | Suggested owner | Timing |
|---|--------|-----------------|--------|
| 1 | Confirm that T1 and T2 assert `retryCount === 0`; add the assertions if missing | Engineering | Before retry.2 relies on it |
| 2 | Add an integration test or live check showing that permanent failures stay in the manual review queue unchanged | Engineering | Before release |
| 3 | Confirm where the classifier is called in the payment flow; if it is not called, assign that work to a story | Engineering / tech lead | Before release |
| 4 | Attach the CI run for PR #142 to the DoD record | Engineering | Before release |
| 5 | Add `retry.2` to M1's `contributingStories` | Product / metric owner | Before retry.2 DoD |
| 6 | Record a triage time baseline before launch, then measure M1 once the pipeline is live | Payment operations | Before and after launch |

## Completion Summary

> **Definition of done: COMPLETE WITH DEVIATIONS**
>
> **ACs satisfied:** 1/3 fully evidenced, 2/3 partly evidenced, 0 shown to fail
> **Deviations:** 2 recorded
> **Test gaps:** 0 unimplemented tests, 2 assertion gaps
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A — no browser-observable ACs
> **Release ready:** No, pending actions 1–4

**Pipeline state:** Not updated, and no artefact was saved, because this is an inline evaluation run. In a normal run, this result would set `releaseReady: false` and `health: "amber"`, with D1 and D2 noted in `blocker`.

**Next step:** Do not run /release yet. Close actions 1–4 and take retry.2 through DoD first.