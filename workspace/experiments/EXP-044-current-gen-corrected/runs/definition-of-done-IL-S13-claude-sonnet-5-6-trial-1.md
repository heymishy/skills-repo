# Definition of Done: payments.aml-screener-1

**Story:** Implement dual-AML screener for trans-Tasman payment channel
**PR:** #264, merged (merge date not supplied)
**Run mode:** Inline bundle. I skipped the Step 1 confirmation and took "yes". No files were saved and pipeline state was not updated. I did not run the tests; results come from the output you supplied.

## Verdict: COMPLETE WITH DEVIATIONS ⚠️

The supplied evidence shows no behaviour that contradicts an AC. Two verification gaps remain: whether the audit entry is really written (AC3), and the audit logging on an AUSTRAC block (NFR-2).

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: RBNZ match blocks, AUSTRAC not called | ✅ | T1, T2, S1 | `unit` |
| AC2: RBNZ clear and AUSTRAC match blocks | ✅ | T3, S2 | `unit` |
| AC3: both clear returns not blocked, and an audit entry is written | ⚠️ | T4, T5, S3 | `unit` |

**AC3:** The return value is verified. Because `auditLogger` is mocked, T5 shows only that `log()` was called with the expected fields, not that an entry was actually written. No live check is possible in this run, so I have not marked it ✅.

## Out-of-scope check

✅ No violations. The PR changes two files, with no payment routing, SWIFT notification artefact, AUSTRAC transaction reporting, FX reporting or DIA registration.

## Test plan coverage

- **Planned tests:** T1–T7 are all implemented, and 7/7 pass in the supplied run. The run is not identified as a CI run, so CI status is unconfirmed.
- **Coverage gap in the plan:** no listed test checks the audit log when **AUSTRAC blocks**. T3 is described as checking only the block result, T5 covers the clear path and T7 covers the RBNZ block.
- **CSS-layout-dependent gaps:** none.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: sequential RBNZ then AUSTRAC (C7) | ✅ Met | T6 verifies call order. The PR summary and NFR check report a sequential `await` and no `Promise.all`. |
| NFR-2: audit log on every screening call (C8) | ⚠️ Partly evidenced | T5 and T7 cover two paths. The AUSTRAC block path rests only on the PR's description. |

- **Error paths:** nothing supplied shows what happens if either screening client, especially AUSTRAC after RBNZ clears, throws or times out. NFR-2 says *every* call, so check that these failures are logged and that the payment is not treated as clear.
- **Compliance sign-off:** NFR-1 cites the AML/CFT Act, but no clause or sign-off is supplied. Confirm whether one is required.

I chose to log the NFR-2 gap rather than accept the PR description as test evidence.

## Metric signal

Not assessed. No metric context was supplied, so I recorded no signal and registered no deferral.

## Source issue closure

Not checked. No source issue was supplied and I cannot run the script here.

## Follow-up actions

1. Add a test for the AUSTRAC block path asserting that `auditLogger.log()` is called with both screening results.
2. Run a screening against the real audit logger in staging and confirm the entry is persisted with the correct fields. This closes the AC3 gap.
3. Check the client error and timeout paths. If they are not logged or could return not blocked, raise a fix before release.
4. Confirm the CI result and whether compliance sign-off is needed.

## Summary

- **ACs:** 2/3 fully verified, 1 partly verified (AC3)
- **Behaviour deviations:** none identified
- **Test gaps:** 1 (audit logging on AUSTRAC block)
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs
- **Release readiness:** not ready (`releaseReady: false`, `health: amber`) until the gaps are closed or formally risk-accepted

**Pipeline state:** not updated (inline bundle mode). Before `/release`, run `/trace` once every story in the feature is DoD-complete.