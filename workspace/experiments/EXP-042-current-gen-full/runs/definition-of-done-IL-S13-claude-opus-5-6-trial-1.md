# Definition of Done: payments.aml-screener-1

**Verdict: COMPLETE WITH DEVIATIONS ⚠️ (not release-ready)**

The screening logic does what the story asked. The deviations are both about the audit trail: no test covers logging when AUSTRAC blocks a payment, and nothing shows an entry reaching the real audit store.

| Field | Value |
|---|---|
| Story | Implement dual-AML screener for trans-Tasman payment channel |
| PR | #264, merged per operator instruction (merge date not supplied) |
| Assessed | 2026-12-30 |
| ACs / tests | 3 / 7 |
| Mode | Inline: no artefact saved, no pipeline state updated |

**Entry conditions:** met. The story and test plan are inline. The DoR artefact is not included, so it is assumed to exist and to have passed.

**Basis:** I reviewed the supplied summaries and test output, not the merged source, and did not re-run the tests.

## AC coverage

| AC | Satisfied | Evidence | Strength | Deviation |
|---|---|---|---|---|
| **AC1:** RBNZ match blocks; AUSTRAC not called | ✅ | T1 and T2 pass | `unit` | None |
| **AC2:** RBNZ clear + AUSTRAC match blocks | ✅ | T3 passes | `unit` | None for the return value; see D1 for logging |
| **AC3:** Both clear, not blocked, audit entry written | ⚠️ | T4 confirms the return value; T5 confirms `auditLogger.log` was called with the correct fields | `unit` | D2 |

AC1 and AC2 describe the module's own return values and calls, so unit evidence is enough. AC3 also claims that an audit entry is written. `auditLogger` is mocked, so T5 proves the call, not the stored record.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Deviations

**D1: Audit logging on an AUSTRAC block is untested (NFR-2, C8)**
- S5 reports "audit log on every call" as PASS, but cites only T5 (both clear) and T7 (RBNZ block).
- T3 covers the AUSTRAC block, but is described as checking only the return value.
- The PR summary says logging occurs on all three paths. That is a code claim with no test behind it.
- **Risk:** a regression could drop the audit record for a blocked payment while all 7 tests still pass.

**D2: Audit entry not verified against the real logger (AC3, NFR-2)**
- No integration or live evidence shows an entry being persisted.

## Out-of-scope check

✅ No violations. The two changed files contain no payment routing, SWIFT notification, AUSTRAC transaction reporting, FX reporting or DIA registration.

## Test plan coverage

- **Planned tests:** 7/7 implemented and passing.
- **CI:** the output supplied is not identified as a CI run on the merge commit, so CI status is unconfirmed.
- **Test gap:** one, D1. The plan itself omitted this case.
- **CSS-layout-dependent gaps:** none.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| **NFR-1:** Sequential RBNZ then AUSTRAC (C7) | ✅ Met | T2, T6 and the PR summary (sequential `await`, no `Promise.all`) |
| **NFR-2:** Audit log on every screening call (C8) | ⚠️ Partially evidenced | T5 and T7 cover two of three outcome paths; persistence unverified |

- **T6 is weaker than claimed:** `Promise.all` could also start the calls in the order `['rbnz', 'austrac']`. T2 is the stronger proof, because AUSTRAC is never called when RBNZ blocks.
- **Compliance sign-off:** NFR-1 cites the AML/CFT Act, but no sign-off is included. Confirm whether the DoR required one.

## Metric signal

No metric context was supplied, so I can't name the metrics.

- **Signal:** `not-yet-measured`
- **Evidence note:** the PR adds only the screener module and its tests, with no evidence of live payments being screened.
- **Date measured:** null

## Source issue closure

Not checked. No source issue was supplied.

## Observations (not deviations)

- **Screening failures:** no AC or test covers an RBNZ or AUSTRAC timeout or error. Confirm that a failure cannot let a payment through, and that it is logged.
- **Integration:** the PR shows no caller for `screenCrossBorder`. Routing is out of scope, so this is expected, but merging alone does not show that payments are being screened.

## Decisions taken (non-interactive run)

- **Step 1, confirm story and PR:** proceeded without confirmation, as eval mode requires.
- **Step 4, test gap D1:** chose **option 2, create a follow-up**. I don't recommend RISK-ACCEPT for an untested audit path on blocked payments.
- **AC3 evidence gap (D2):** marked ⚠️ with a follow-up.

## Follow-up actions

| # | Action | Priority |
|---|---|---|
| 1 | Add T8: on RBNZ clear + AUSTRAC match, assert `auditLogger.log` is called once with the correct fields, including both screening results | Before release |
| 2 | Verify with the real `auditLogger` that entries persist for all three outcomes | Before release |
| 3 | Define and test behaviour when either screening client fails | Before release; needs a product/compliance decision |
| 4 | Confirm the CI result on the merge commit and any required compliance sign-off | Before release |
| 5 | Supply the metric names and a measurement date once the screener is in use | After integration |

## Completion summary

> **Definition of done: COMPLETE WITH DEVIATIONS ⚠️**
>
> ACs satisfied: 2/3 fully, 1/3 partially (AC3)
> Deviations: 2 recorded
> Test gaps: 1 gap
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> UI-evidence gate: N/A — no browser-observable ACs

**Pipeline state:** not updated, as eval mode requires. In a normal run, this verdict would set `releaseReady: false` and `health: "amber"`, with D1 and D2 noted in `blocker`.

**Next step:** complete actions 1 to 4 before `/release`. I can't tell whether this is the feature's last story. If it is, run `/trace` first.