# Definition of Done: payments.aml-screener-1

**Verdict: COMPLETE WITH DEVIATIONS** (not released; `releaseReady: false` would apply)

Non-interactive run. Choices made: proceeded on the operator's statement that PR #264 is merged; treated the inline bundle as satisfying the entry conditions; did not save artefacts or update pipeline state, as eval mode requires. I also have no file or command access in this session, so I could not read `.github/context.yml`, run `gh`, or run `check-source-issue-closure.js`.

## AC coverage

| ID | Requirement | Status | Verification strength | Evidence |
|----|-------------|--------|-----------------------|----------|
| AC1 | RBNZ match returns `{ blocked: true, blockedBy: 'RBNZ_SANCTIONED' }`; AUSTRAC not called | ✅ | unit | T1, T2 pass; `austracClient.screen` confirmed not called |
| AC2 | RBNZ clear + AUSTRAC match returns `{ blocked: true, blockedBy: 'AUSTRAC_WATCHLIST' }` | ✅ | unit | T3 passes |
| AC3 | Both clear returns `{ blocked: false, blockedBy: null }` and writes an audit log entry | ⚠️ | unit | T4 passes for the return value. T5 checks `auditLogger.log` was called with correct fields, but the logger is mocked. Persistence of a real audit entry is not verified. |

## NFR check

| ID | Requirement | Status | Verification strength | Evidence |
|----|-------------|--------|-----------------------|----------|
| NFR-1 | Sequential RBNZ-then-AUSTRAC, no `Promise.all` (C7) | ✅ | unit | T6 call order `['rbnz', 'austrac']`; sequential `await` in diff |
| NFR-2 | `auditLogger.log()` on every screening call (C8) | ⚠️ | unit | T5 (clear) and T7 (RBNZ block) confirm the call against a mock. No test confirms a real audit record is produced. |
| Compliance | RBNZ AML/CFT Act clause obligations, with sign-off if required | ⚠️ not evidenced | none | No sign-off record in the inputs |

## Out-of-scope check

✅ No routing, SWIFT notification, AUSTRAC transaction reporting, FX reporting, or DIA registration in the diff. Two files only.

## Test plan coverage

- 7 of 7 planned tests implemented and passing.
- No `CSS-layout-dependent` gaps, so the layout gap audit is not applicable.
- UI-evidence gate: N/A, no browser-observable ACs.
- **Test gap:** the RBNZ and AUSTRAC clients are mocked throughout. The sanctions-blocking behaviour is verified only against mock responses, not against either real or sandbox screening service.

## Metric signal

Not assessed. The inline bundle contains no metric context, so I have not recorded a signal or invented an evidence note. Supply the feature's metrics to complete this section.

## Source issue closure

Not checked. Requires `gh` and the closure script, which I cannot run here.

## Deviations and follow-up actions

1. **AC3 / NFR-2:** add an integration test that writes through the real `auditLogger` and asserts a persisted record. Until then, record this as a deviation.
2. **Test gap:** add an integration or sandbox test against the real RBNZ and AUSTRAC screening clients, so the blocking claim is verified beyond mocks.
3. **Compliance:** attach sign-off against the RBNZ AML/CFT Act clauses, or log a RISK-ACCEPT in `/decisions`.
4. **Metrics:** supply the metric context so Step 6 can be completed.
5. **Source issue:** confirm the source issue is closed, or close it with the PR reference, once `gh` is available.

## Guardrail values I would write (not saved)

- Compliance sign-off gap: `not-met`, with the evidence note above.
- NFR-1: `met`, assessed by `/definition-of-done`.
- NFR-2: `not-assessed` until the integration test exists.

Pipeline state was not updated, so the mandatory state-write confirmation does not apply to this run.