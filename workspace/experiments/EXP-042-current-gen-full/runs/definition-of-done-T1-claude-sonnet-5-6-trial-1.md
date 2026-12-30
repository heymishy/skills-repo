# Definition of Done: ham.9, Payment status webhook delivery

**Feature:** Hamilton Core Banking, Webhook Notifications
**Epic:** Notification and Reporting
**PR:** #214, merged 2026-05-14
**DoD date:** 2026-12-30
**Verdict: INCOMPLETE ❌.** AC4 has no evidence, and AC1 is only partly verified.

This ran in eval mode on the inline artefacts, so no files or pipeline state were written.

## AC coverage

| AC | Result | Evidence | Verification strength | Notes |
|----|--------|----------|-----------------------|-------|
| AC1: signed POST within 500ms | ⚠️ Partial | T1 (POST triggered), T2 (HMAC header present and valid), reported passing | `unit` | Real receipt by a subscriber and the 500ms limit are not evidenced. No listed test names the body shape either. |
| AC2: retries, backoff, dead-letter | ✅ | T3 (dead-letter entry), T4 (1s/2s/4s delays), reported passing | `unit` | See the two points to confirm below. |
| AC3: status filter | ✅ | T5 (non-matching status not delivered), reported passing | `unit` | None |
| AC4: P99 ≤ 500ms at 100 concurrent | ❌ Not satisfied | None. No load test exists. | None | GAP-1, HIGH RISK |

The PR mentions "unit + integration tests" but does not say which tests are integration tests. I have tagged the evidence `unit`.

**AC2 points to confirm:**
- **Attempt count:** "Retries up to 3 times" with 1s, 2s and 4s delays implies four attempts in total. "Dead-letter after the third failure" implies three attempts, which leaves no place for the 4s delay. Check what the code does and correct either the AC or the code.
- **Timeouts:** The AC covers non-2xx responses and timeouts. The test summary does not show that the timeout path is tested.

**AC4 decision:** I took option 1, a follow-up story. I did not choose RISK-ACCEPT, because accepting an untested performance target needs a named human decision. Reopening the PR is the alternative if the 500ms target must hold before this work can stay merged.

## Deviations
1. **AC4 was merged without its required load test.** The DoR warning W1 was acknowledged with the intent to add the test before DoD. That has not happened.
2. **GAP-1 was deferred without a RISK-ACCEPT** in `/decisions`.

**Source issue closure:** Not applicable, as the story names no source issue.

## Out-of-scope check
✅ No violations found in the PR description. The subscriber store is an in-memory Map as intended, and no replay or subscriber-side verification is described. This check did not include the diff.

## Test plan coverage
- **Implemented:** T1 to T5, reported 5/5 passing. I did not run them or see CI output.
- **Gap:** The AC4 load test is missing. I chose option 2, a follow-up to implement it.
- **CSS-layout gaps:** None.
- **UI-evidence gate:** Not applicable, as no AC describes browser behaviour.

## NFR check
The story records "NFRs: None, reviewed 2026-05-09", and no NFR profile was supplied.

⚠️ That declaration conflicts with the ACs. AC4 is a performance target and AC1 sets a signing requirement. Record both as NFRs. The missing performance evidence is already counted under AC4.

## Metric signal
No metric context was supplied, so no metric was assessed and no deferred item was registered. If ham.9 contributes to a feature metric, its signal still needs to be captured.

## Follow-up actions
1. **Load test AC4:** Run 100 concurrent status transitions against the integration environment and record P99 delivery latency against the 500ms target.
2. **Live check AC1:** Send a settled transition to a real HTTPS endpoint. Confirm the body, independently recompute `X-Hamilton-Signature`, and measure the time from transition to send.
3. **Resolve AC2:** Confirm the attempt count and add a timeout test if there isn't one.
4. **Correct the NFR record** for performance and signing.

The PR was merged some months ago. If a load test or live check has been run since, supply the results and re-run this DoD.

## Summary

> **Definition of done: INCOMPLETE**
>
> ACs satisfied: 2/4 (1 partial, 1 not satisfied)
> Deviations: 2 recorded
> Test gaps: 1 (AC4 load test)
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed (AC4 has none)
> UI-evidence gate: N/A, no browser-observable ACs

**Intended state (not written):** `prStatus: merged`, `releaseReady: false`, `health: amber`, with the AC4 load test as the blocker. `dodStatus` should not be set to `complete`. This story is not ready for `/release`.