# Definition of Done: rtp.3, Enforce 10-second acknowledgement SLA

**PR:** #209 (merged; merge date not supplied)
**Verdict: COMPLETE WITH DEVIATIONS**

The code and tests cover all three ACs. However, the evidence for AC1 and AC2 does not show that a pacs.002 reaches the counterparty in time.

I ran this from the inline artefacts, so no files were saved and no state or timing records were written. I assumed the DoR artefact exists and passed, and skipped the interactive confirmation.

## AC coverage

| AC | Status | Evidence | Verification strength | Notes |
|----|--------|----------|----------------------|-------|
| AC1: positive ACK within 10s | ⚠️ | T1, S1 pass | `unit` | Jest fake timers. No real send or delivery is shown. |
| AC2: negative ACK before deadline when processing exceeds 9,500ms | ⚠️ | T2, S2 pass | `unit` | Timer logic is proven, but not delivery before 10s in a running system. |
| AC3: receipt time, ACK time and elapsed time logged per message | ✅ | T3, T4, S3 pass | `unit` | Covers the log write, not retention in a deployed log store. |

S1–S4 are reported as PASS with no environment described, so I have not counted them as live verification.

**UI-evidence gate:** N/A, as no AC is browser-observable.

## Out-of-scope check
✅ No violation found. The diff summary shows no fraud vendor integration, outbound RTP or batch reconciliation. The 200-message harness tests this story's NFR-1 and is not AML load testing infrastructure.

## Test plan coverage
✅ All 5 planned tests are implemented and passing (2 suites, run with `npm test`, Jest).
- The output supplied does not say whether it came from CI or a local run.
- No CSS-layout-dependent gaps apply.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: P99 < 9,000ms at 40 tps, 200 messages | ✅ Met as specified | T_NFR_1 passes, `integration-real-code` |

Limits of this result:
- The observed P99 value is not recorded, so the headroom is unknown.
- 200 messages at 40 tps is only about 5 seconds of load.
- The AML screening is a stub, so the result does not show latency with real screening.

## Metric signal
**Signal:** not-yet-measured
**Evidence note:** No metric context was supplied, and there is no production or staging measurement of acknowledgement timing.
**Date measured:** null

No metric name was supplied, so there is nothing to update or register as a deferral. If the feature has a metric that rtp.3 contributes to, record it against that metric.

## Source issue closure
Not checked. No source issue was supplied.

## Risks to check
These come from the diff summary. I have not seen the code, so they are questions rather than confirmed defects.

1. **Late completion after rejection.** `Promise.race` does not cancel the losing promise. After a negative ACK, processing could still post the payment or send a second, positive ACK. No listed test covers this. Check it first, because it could leave a payment accepted after the sender was told it was rejected.
2. **Where the clock starts.** `withSlaTimer` wraps the handler. Any queueing before the handler runs would not count towards the 10 seconds, although the ACs measure from receipt.
3. **Blocked event loop.** `setTimeout` can fire late under CPU-bound work, which would eat into the 500ms buffer.

## Follow-up actions
1. **AC1 and AC2:** run a live check in staging. Send one on-time and one deliberately slow message, then confirm the counterparty or simulator receives each pacs.002 within 10s.
2. **Late completion:** review the code and add a test showing that a timed-out message cannot later post or send a positive ACK. If it can, raise a fix story before release.
3. **Receipt timestamp:** confirm it is captured at message receipt.
4. **NFR-1:** record the observed P99, and re-run a longer load test once real screening is integrated.
5. **CI:** confirm the 5 tests passed in CI for PR #209.

## Summary

> **Definition of done: COMPLETE WITH DEVIATIONS**
>
> ACs fully verified: 1/3 (AC1 and AC2 passing at unit level only)
> Scope deviations: none
> Verification gaps: 2 (AC1, AC2)
> Test gaps against the plan: none
> Verification strength (ACs): 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A

**Release readiness:** not ready (`releaseReady: false`, health amber) until follow-ups 1 and 2 are closed. If this is the last story in the feature, run `/trace` before `/release`.