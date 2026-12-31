# Definition of Done: payments.aml-screener-1

**Story:** Implement dual-AML screener for trans-Tasman payment channel
**PR:** #264, merged per operator instruction (merge date not supplied)
**Assessed:** 2026-12-31
**Verdict: COMPLETE WITH DEVIATIONS ⚠️**

**The screening logic is sound, but `releaseReady` should be false.** The audit trail is not tested for payments blocked by AUSTRAC, and no evidence shows an audit record being written outside mocks.

I reviewed the supplied evidence only; I did not inspect the source or rerun the tests. The DoR artefact was not included and is assumed to have passed.

## AC coverage

| AC | Status | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: RBNZ match blocks; AUSTRAC not called | ✅ | T1, T2 | `unit` |
| AC2: RBNZ clear + AUSTRAC match blocks | ✅ | T3 | `unit` |
| AC3: both clear returns not blocked; audit log entry written | ⚠️ | T4 proves the return value. T5 proves only that a mocked `auditLogger.log()` was called with the correct fields. | `unit` |

**2 of 3 ACs are fully satisfied.** AC1 and AC2 describe the module's own logic, so unit evidence is enough. It does not show that the real RBNZ and AUSTRAC clients return responses in the shape the mocks assume.

AC3 claims an entry is *written*, which is an effect outside the module. A mocked logger cannot confirm that.

## Scope check

✅ **No violations.** The PR summary lists two files, with no payment routing, SWIFT notification artefact, AUSTRAC transaction reporting, FX reporting or DIA registration.

## Test plan coverage

✅ **7 of 7 planned tests are implemented and passing** in the supplied test output. That output is not identified as a CI run, so CI status is unconfirmed. No CSS-layout-dependent gaps apply.

⚠️ **The plan itself has a gap:** no test checks the audit log when AUSTRAC blocks a payment. T3 is described as checking only the block result.

## NFR check

| NFR | Status | Finding |
|-----|--------|---------|
| NFR-1: sequential RBNZ then AUSTRAC (C7) | ✅ Met | T2, T6 and the PR summary support this together. |
| NFR-2: audit log on every screening call (C8) | ⚠️ Not fully evidenced | T5 covers the clear path and T7 the RBNZ block. The AUSTRAC block path rests on the PR summary alone. |

- **NFR-1:** T6 alone is weak proof. `Promise.all` could also start RBNZ first and produce the same call order. T2 is the stronger evidence, because it shows AUSTRAC is never called after an RBNZ block.
- **NFR-2:** S5 is marked PASS for "every call" but cites only two of the three outcome paths.
- **Compliance sign-off:** NFR-1 cites the AML/CFT Act, but no specific clause or sign-off is included. Confirm whether sign-off is required and recorded.

## Deviations

| # | Deviation | Decision (recommended option taken) |
|---|-----------|-------------------------------------|
| D1 | Audit logging on an AUSTRAC block is untested | Create a follow-up; do not risk-accept, as this is a compliance audit trail |
| D2 | AC3's audit write is proven only against a mock | Create a follow-up for a live or staging check |

## Metric signal

**No signal recorded.** The bundle included no metric context, so I can't name a metric or assign a status. If this story contributes to one, supply its name and either a result or the reason it can't be measured yet.

## Source issue closure

**Not checked.** No source issue was supplied.

## Follow-up actions

1. **Before release:** add a test for RBNZ clear + AUSTRAC match that asserts `auditLogger.log()` is called with the correct fields.
2. **Before release:** run all three outcomes in staging with the real audit logger, and confirm each record is persisted and retrievable.
3. **Before release:** confirm what happens if RBNZ, AUSTRAC or the audit logger errors or times out. No AC covers this, so it is not a deviation, but a payment must not pass unscreened.
4. **Before release:** confirm the compliance sign-off position and the passing CI run for PR #264.
5. **Housekeeping:** add the PR merge date, any metric context and any source issue to the record.

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> **ACs satisfied:** 2/3 (AC3 partly evidenced)
> **Deviations:** 2 recorded
> **Test gaps:** 1 (audit log on AUSTRAC block)
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A, no browser-observable ACs
> **Recommended state:** `releaseReady: false`, `health: "amber"`

**Pipeline state:** not updated and no artefact saved, as required for an inline run. Timing and follow-up records were not written either.

**Next step:** do not run `/release` yet. Close actions 1 to 4 first. I can't tell whether this is the feature's last story; if it is, run `/trace` before `/release`.