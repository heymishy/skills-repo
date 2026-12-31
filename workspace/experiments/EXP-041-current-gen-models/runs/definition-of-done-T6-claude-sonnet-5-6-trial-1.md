# Definition of Done: ttp.4, RBNZ FX transaction reporting

**Feature:** Trans-Tasman Retail Payments
**PR:** #318, merged 2026-06-12
**Assessed:** 2026-12-30, from the inline artefacts only (I did not inspect code or CI, or run tests)

## Verdict: COMPLETE WITH DEVIATIONS

All three ACs are satisfied on the supplied test evidence. **NFR-1 (compliance sign-off) is not met, and no live FX report may be submitted until it is.** DoR warning W1 allows this verdict only if the follow-up is tracked (see Follow-up actions).

⚠️ **Check this first:** the compliance review was scheduled for 2026-06-20, more than six months ago. Nothing supplied says whether it happened. If it did, attach the sign-off and reassess NFR-1. If it didn't, confirm that no live submission has been made and reschedule the review.

## AC coverage

| AC | Result | Evidence | Verification strength |
|----|--------|----------|-----------------------|
| AC1: report created with required fields | ✅ | T1, T2 | `unit` |
| AC2: passes schema validation | ✅ | T3, against portal SDK schema v2.3 | `unit` |
| AC3: queued as PENDING within 2 business days | ✅ | T4, T5 | `unit` |

The strength tags are a conservative assumption, since the artefacts don't say what the tests mock. AC2 shows conformance to the SDK schema, not acceptance by the live portal.

**Points to confirm (not recorded as deviations):**
- **AC1 fields:** T2's description doesn't name AUD equivalent, counterparty name or report reference. I've relied on T1's "all required fields".
- **AC1 trigger:** the PR's change list shows no settlement run file. Check that the real settlement run calls the generator.
- **AC3 business days:** check that the calculation handles weekends and public holidays.

## Out-of-scope check
✅ No violations apparent from the PR description.

## Test plan coverage
✅ T1–T5 are implemented and reported passing (5/5). The PR doesn't say whether that was in CI. No CSS-layout gaps apply.

**GAP-1** (compliance, high) remains open. A passing test cannot close it.

## NFR check

| NFR | Status | Evidence |
|-----|--------|----------|
| NFR-1: format v2.3 conformance and documented compliance sign-off | **Not met** | Schema test T3 supports format conformance. No compliance review or sign-off is recorded. |

## Deviations
1. **Merged without the NFR-1 compliance review**, to unblock ttp.5. Any format changes the review asks for will need further work after merge.

## Metric signal

**M4: Trans-Tasman payment channel adoption**
- **Signal:** not-yet-measured
- **Evidence note:** the feature is not in production, and M4 can't be measured until full go-live
- **Date measured:** null

## Source issue closure
Not applicable: no source issue is named.

## Follow-up actions
1. **Obtain and document compliance sign-off** before the first live submission. Assign a named owner and a due date.
2. **Make the block enforceable.** Submission is a manual ops task, so add a sign-off check to the ops runbook or put a hold on the queue. A PENDING entry alone doesn't show that submission is blocked.
3. **Gate go-live on the sign-off.** If live settlement starts without it, you would face either submitting an unreviewed format or missing the 2-business-day deadline.
4. **Log the risk** in `decisions.md`, if W1's acknowledgement isn't already recorded there.

## Summary
- **ACs satisfied:** 3/3
- **Deviations:** 1
- **Test gaps:** no unimplemented tests; 1 open compliance gap (GAP-1)
- **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed
- **UI-evidence gate:** N/A, no browser-observable ACs
- **Release ready:** **No**

**Not written (eval mode):** no DoD artefact, pipeline state, timing record or M4 deferral was saved. When recording this for real, use `releaseReady: false`, `health: amber` and NFR-1 `not-met`.