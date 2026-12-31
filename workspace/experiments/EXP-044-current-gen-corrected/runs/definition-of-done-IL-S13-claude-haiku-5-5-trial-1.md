# Definition of Done: payments.aml-screener-1

**Verdict: COMPLETE**

Eval mode: artefacts were not saved to disk and `pipeline-state.json` was not updated. No tools were available, so the source-issue script and the trace-report lookup were not run.

## Entry conditions

- PR #264 is merged (per operator instruction).
- Story, test plan, and DoR artefacts were supplied inline. I took the DoR as having passed, per the run instructions.

## AC coverage

| AC | Requirement | Evidence | Verification strength | Status |
|----|-------------|----------|-----------------------|--------|
| AC1 | RBNZ match returns `{ blocked: true, blockedBy: 'RBNZ_SANCTIONED' }`; AUSTRAC not called | T1, T2 | unit | ✅ |
| AC2 | RBNZ clear and AUSTRAC match returns `{ blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' }` | T3 | unit | ✅ |
| AC3 | Both clear returns `{ blocked: false, blockedBy: null }` and writes an audit log entry | T4, T5 | unit | ✅ |

**Result:** 3 of 3 ACs satisfied.

The evidence is unit-level, with clients mocked via `jest.mock`. That is adequate for the ACs as written, because they specify return values and call behaviour of the screener module. None of the ACs depends on browser-observable behaviour, so the UI-evidence gate does not apply.

## Out-of-scope check

No routing logic, SWIFT notification artefact, AUSTRAC transaction reporting, FX reporting, or DIA registration appears in the diff. The PR touches two files, both within scope. **No scope deviation.**

## Test plan coverage

All 7 planned tests (T1–T7) are implemented and passing. The run output shows 7 of 7 passing. **No test gaps.**

No `CSS-layout-dependent` gaps were listed, so the layout gap audit is N/A.

## NFR check

- **NFR-1 (sequential RBNZ then AUSTRAC, C7):** Verified by T6, which checks call order as `['rbnz', 'austrac']`. The diff has no `Promise.all`. **Met.**
- **NFR-2 (audit trail on every call, C8):** `auditLogger.log()` is exercised on the RBNZ-block path (T7, with `austracResult: null`), the AUSTRAC-block path, and the both-clear path (T5). **Met.**

## Metric signal

No metric context was included in the bundle, so no signal was captured. **Not assessed.** A follow-up is needed to record the metric signal for this story, or a `not-yet-measured` note with evidence, if the feature has a metric linked to it.

## Source issue closure

Not checked. The `check-source-issue-closure.js` script could not be run in this environment.

## Deviations and observations

- **Deviations:** None.
- **Observation:** The ACs are verified against mocked RBNZ and AUSTRAC clients. Nothing in the evidence shows the real clients returning the expected results. For a regulated sanctions screener, I recommend a live integration check against the real sanctions and watchlist endpoints before the channel goes live. This is not an AC gap, so it does not block the verdict, but it should be tracked as a follow-up.

## Guardrails (for the state update, not written in eval mode)

- NFR-1 → `status: "met"`, `category: "nfr"`
- NFR-2 → `status: "met"`, `category: "nfr"`

## Release readiness

If this is the last story in its feature, run `/trace` before `/release`. I could not check the trace-report state or the other stories' DoD status from here, so that check is still open.