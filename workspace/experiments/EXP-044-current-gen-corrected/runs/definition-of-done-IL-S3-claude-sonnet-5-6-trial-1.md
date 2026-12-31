# Definition of Done: rtp.3, Enforce 10-second acknowledgement SLA

**PR:** #209 (merged; merge date not supplied)
**Assessed:** 2026-12-31
**Mode:** inline artefacts. I skipped the Step 1 confirmation, saved no artefact and did not update pipeline state. The DoR artefact and full test plan are assumed to exist and to have passed.

## Verdict: COMPLETE ✅

## AC coverage

| AC | Result | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: positive pacs.002 within 10s | ✅ | T1 and S1 pass. On staging against the scheme sandbox, the counterparty endpoint received the ACK in 1.8s. | `live-verified` | None |
| AC2: negative pacs.002 before the deadline when processing exceeds 9,500ms | ✅ | T2 and S2 pass. On staging with delayed processing, the negative ACK was received at 9.6s. | `live-verified` | None |
| AC3: receipt time, ACK time and elapsed time logged per message | ✅ | T3, T4 and S3 pass. The staging log showed all three fields for both the normal and the timed-out payment. | `live-verified` | None |

**UI-evidence gate:** not applicable, as no AC describes browser behaviour.

## Out-of-scope check

✅ No violations. The diff summary shows no fraud vendor integration, outbound RTP, AML load testing infrastructure or batch reconciliation. The AML screening stub is unchanged.

## Test plan coverage

✅ All 5 planned tests (T1–T4 and T_NFR_1) are implemented and passing: 2 suites and 5 tests via `npm test`. There are no test gaps, and the supplied summary lists no CSS-layout-dependent gaps.

## NFR check

| NFR | Result | Evidence | Verification strength |
|-----|--------|----------|-----------------------|
| NFR-1: P99 < 9,000ms at 40 tps (200-message load test) | ✅ Met as specified | T_NFR_1 and S4 pass | `integration-real-code` |

**Limit of this evidence:** the load test is a test-harness run, and the live staging check covered individual payments, not load. At 40 tps, 200 messages is only about 5 seconds of traffic. This meets the NFR's stated test, but it does not show how staging or production behaves under longer load or with real downstream latency.

## Metric signal

Not assessed. No metric context was supplied, so I have recorded no signal and registered no deferral. If the feature's `metrics` array lists rtp.3 as a contributing story, capture that signal when saving this DoD.

## Source issue closure

Not checked. No source issue was supplied, and I cannot run commands here.

## Observation to check (does not change the verdict)

The diff summary says the SLA wrapper uses `Promise.race`. That does not cancel the processing that loses the race. Unless the code handles this elsewhere, a payment could receive a negative ACK at 9.5s and still be processed or posted afterwards. No AC or listed test covers this, and I have not seen the code. Please check the handler, and raise a follow-up story if late completion is not blocked or reversed.

## Summary

- **ACs satisfied:** 3/3
- **Deviations:** none
- **Test gaps:** none
- **AC verification strength:** 0 unit, 0 integration-real-code, 3 live-verified, 0 production-observed
- **Follow-up:** check late completion after a negative ACK

**Still to do in the repository:**
- Save this to `artefacts/[feature]/dod/[story-slug]-dod.md`.
- Update pipeline state, NFR profile status and guardrails.
- If this was the feature's last story, run `/feature-playback` and then `/trace` before `/release`.