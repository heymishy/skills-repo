# Definition of Done: payments.aml-screener-1

**Story:** Implement dual-AML screener for trans-Tasman payment channel
**PR:** #264, merged (merge date not supplied)
**Assessed:** 2026-12-30
**Verdict: COMPLETE WITH DEVIATIONS**

The code behaves as the ACs describe in unit tests, and I found no behavioural deviation or scope breach. There are two evidence gaps on the audit trail: persistence of the log entry, and the AUSTRAC-block path.

## AC coverage

| AC | Status | Evidence | Verification strength | Deviation |
|----|--------|----------|-----------------------|-----------|
| AC1: RBNZ match blocks, AUSTRAC not called | ✅ | T1, T2, S1 | `unit` | None found |
| AC2: RBNZ clear and AUSTRAC match blocks | ✅ | T3, S2 | `unit` | None found |
| AC3: Both clear, not blocked, audit entry written | ⚠️ | T4, T5, S3 | `unit` | Return value verified; entry being written is not |

**AC3:** `auditLogger` is mocked, so T5 proves that `log()` was called with the correct fields. It does not prove that an audit entry was persisted.

## Out-of-scope check

✅ No violations. The PR summary shows two files (module and tests), with no payment routing, SWIFT notification artefact, AUSTRAC transaction reporting, FX reporting or DIA registration.

## Test plan coverage

- **Planned tests:** all 7 (T1–T7) are implemented and passing.
- **CI:** the run output shows 7/7 passing, but does not say whether it came from CI.
- **CSS-layout-dependent gaps:** none.
- **UI-evidence gate:** N/A, as no AC is browser-observable.

**Coverage gap:** no listed test asserts audit logging when **AUSTRAC blocks**. T5 covers the clear path and T7 the RBNZ block. The PR summary and NFR check say all three paths log, but T3 is only described as checking the block result.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: sequential RBNZ then AUSTRAC, no `Promise.all` (C7) | ✅ | Sequential `await` confirmed; T2 shows AUSTRAC is not called on an RBNZ block; T6 checks call order |
| NFR-2: `auditLogger.log()` on every screening call (C8) | ⚠️ | T5 and T7 cover two paths. The AUSTRAC-block path is asserted by description only |

- **T6 strength:** if its mocks record order at invocation time, `Promise.all` would also produce `['rbnz', 'austrac']`. T2 is the stronger guard against that regression.
- **Client errors:** nothing supplied shows what happens if either screening client throws. "Every screening call" could include failed calls, so confirm whether these must be logged.
- **Compliance sign-off:** NFR-1 cites the RBNZ AML/CFT Act, but no clause or sign-off record is in the material. Confirm whether sign-off is required.

## Metric signal

Not assessed. No metric context was supplied, so I have recorded no signal and registered no deferral.

## Source issue closure

Not checked. No source issue was supplied, and I cannot run commands here.

## Follow-up actions

I took the follow-up option rather than a RISK-ACCEPT, since these are audit-trail gaps that can be closed.

1. **Add a test for the AUSTRAC-block path** that asserts `auditLogger.log()` is called with the correct fields.
2. **Verify audit persistence** against a real running instance: run a clear screening and confirm the entry exists in the audit store.
3. **Confirm client-error behaviour** and, if failed calls must be logged, test it.
4. **Confirm the compliance sign-off requirement** and record the outcome.

## Summary

- **ACs satisfied:** 2/3 fully, 1 partial (AC3)
- **Behavioural deviations:** none found
- **Evidence gaps:** AC3 persistence and NFR-2 AUSTRAC-block path
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **Release readiness:** not ready (`releaseReady: false`, `health: amber`) until follow-ups 1 and 2 are closed or explicitly risk-accepted

**Pipeline state not updated.** This was an inline-artefact run, so no DoD file, `pipeline-state.json` entry or timing record was written. Feature completion was not checked; if this is the last story in the feature, run `/trace` before `/release`.