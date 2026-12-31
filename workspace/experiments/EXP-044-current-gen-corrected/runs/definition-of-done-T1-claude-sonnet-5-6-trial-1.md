# Definition of Done: ham.9, Payment status webhook delivery

**Verdict: INCOMPLETE ❌** (not release-ready)

AC4 has no test or measurement, and AC1's real delivery and 500ms timing are not verified.

| Field | Value |
|---|---|
| Feature | Hamilton Core Banking: Webhook Notifications |
| PR | #214, merged 2026-05-14 |
| DoD date | 2026-12-31 |
| DoR | PROCEED, W1 acknowledged, oversight Low |
| Source issue | None named in the supplied story |

This is based on the supplied summaries. I did not inspect the code or CI, or run any tests.

## AC coverage

| AC | Result | Evidence | Verification strength | Notes |
|---|---|---|---|---|
| AC1: signed POST within 500ms | ⚠️ Partial | T1, T2 | `unit` | POST trigger and HMAC header are tested. Real HTTPS delivery and the 500ms limit are not evidenced. The summary also doesn't show that the body fields are asserted. |
| AC2: retry, backoff, dead-letter | ✅ | T3, T4 | `unit` | See the wording ambiguity below. A timeout failure is not shown as separately tested. |
| AC3: status filter | ✅ | T5 | `unit` | A filtered subscriber receives nothing for a non-matching status. |
| AC4: P99 ≤ 500ms at 100 concurrent | ❌ Not satisfied | None | None | No load test exists (GAP-1, HIGH RISK). |

The PR mentions unit and integration tests but doesn't say which tests are which, so I tagged them all `unit`.

**AC2 ambiguity:** three retries at 1s, 2s and 4s means four attempts in total. "Dead-letter after the third failure" could mean only three attempts, which would never reach the 4s delay. Check which behaviour T3 and T4 assert, then correct the AC or the code. If they differ, AC2 should be downgraded.

**UI-evidence gate:** N/A, as no AC describes browser behaviour.

**AC4 decision:** I took option 1, a follow-up story. I did not RISK-ACCEPT the gap, because no measurement supports accepting it. Reopening PR #214 isn't warranted without evidence of a code defect.

## Out-of-scope check

No violations are apparent from the PR description:
- The subscriber registry is an in-memory Map, as specified.
- No historical replay is described.
- No subscriber-side signature verification is described.

## Test plan coverage

- **Tests:** T1–T5 are reported passing (5/5). CI status was not independently confirmed.
- **Test gap:** AC4 has no tests. I chose option 2, implement it through a follow-up rather than accept the gap.
- **W1 not honoured:** the DoR warning was acknowledged with the intent to add the load test before DoD. It has not been added, and there is no RISK-ACCEPT in `/decisions`.
- **CSS layout gaps:** none.

## NFR check

The story says "NFRs: None, reviewed 2026-05-09", and no feature NFR profile was supplied. No separate NFRs were checked.

This conflicts with AC1 and AC4, which set performance targets. The NFR entry should be corrected to record the 500ms P99 target. That target is currently **not evidenced**.

## Metric signal

No metric context was supplied, so no signal was assessed or recorded.

## Follow-up actions

1. **Create the load test story (blocks release).** Run 100 concurrent status transitions against the integration environment. Measure from transition event to delivery at the subscriber, and report P99 against the 500ms limit. If it fails, fix and re-run.
2. **Verify AC1 live.** Trigger a real "settled" transition to an HTTPS test subscriber. Capture the body and signature, verify the HMAC independently, and record the elapsed time.
3. **Resolve the AC2 attempt count**, and confirm that a timeout triggers a retry.
4. **Update the story's NFR entry** with the performance target.
5. **Re-run `/definition-of-done`** with the new evidence. If any of this work has been done since the merge, supply it then.

## Summary

> **Definition of done: INCOMPLETE ❌**
>
> - **ACs satisfied:** 2/4 (AC1 partial, AC4 not satisfied)
> - **Deviations:** 2 (AC1 verification gap, AC4 unmet)
> - **Test gaps:** 1 (AC4)
> - **Verification strength:** 3 unit, 0 integration-real-code, 0 live-verified, 0 production-observed, 1 with no evidence
> - **UI-evidence gate:** N/A

**Pipeline state was not updated and no artefact or timing record was saved** (inline mode). If you record this manually, don't set `dodStatus: "complete"`. Use `releaseReady: false` and `health: "amber"`, with the AC4 gap as the blocker. Don't proceed to `/release` for this story.