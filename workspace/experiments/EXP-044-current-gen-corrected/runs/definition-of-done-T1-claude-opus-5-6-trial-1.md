# Definition of Done: ham.9, Payment status webhook delivery

**Verdict: INCOMPLETE ❌** (not release-ready)

AC4 has no evidence. The load test promised at DoR (W1) was not delivered, and its high-risk gap was never risk-accepted.

**PR:** #214, merged 2026-05-14 | **Assessed:** 2026-12-31 | **ACs:** 4 | **Planned tests:** 5

**Basis:** This was assessed from the inline bundle only. I did not inspect the merged code, CI run or test source, so test evidence is as reported in the PR description.

## Entry conditions

| Condition | Result |
|---|---|
| PR merged | ✅ |
| Story, test plan and DoR supplied | ✅ DoR verdict: PROCEED, with W1 acknowledged |

## AC coverage

| AC | Status | Evidence | Strength | Deviation or gap |
|---|---|---|---|---|
| **AC1** Signed POST within 500ms | ⚠️ Partial | T1 (POST sent), T2 (HMAC valid) | `unit` / `integration-real-code`; split not stated | No listed test covers the 500ms limit or the body fields. Real delivery to an external endpoint is not shown. |
| **AC2** Retry, backoff, dead-letter | ⚠️ Partial | T3 (dead-letter entry), T4 (1s/2s/4s delays) | `unit`; T4 uses a spy | Timeout failures are not named in any test. The retry count is also ambiguous (see D3). |
| **AC3** Status filter | ✅ Satisfied | T5 | `unit` | None. Filtering is internal logic, so this evidence is proportionate. |
| **AC4** P99 ≤ 500ms at 100 concurrent | ❌ Not satisfied | None | None | GAP-1: the load test the AC requires does not exist. |

**AC4 decision: option 1, create a follow-up story.** The PR is already merged, and a RISK-ACCEPT needs a named human owner, so I have not recorded one.

**UI-evidence gate:** N/A, no browser-observable ACs.

## Deviations

- **D1 (High): AC4 shipped unverified.** "All tests pass (5/5)" is accurate for the planned tests, but none of them covers AC4.
- **D2 (High): the W1 commitment was missed.** The DoR proceeded on the stated intent to add a load test before DoD. GAP-1 is still open, with no RISK-ACCEPT in `/decisions`.
- **D3 (Medium): AC2 is ambiguous.** Three retries with 1s/2s/4s delays implies four attempts. Dead-lettering "after the third failure" could mean three attempts, in which case the 4s delay would never be used. T3 and T4 may reflect different readings, so check the code and clarify the AC.
- **D4 (Medium): the test plan overstates AC1 and AC2.** Both are marked "Full" despite the gaps above.

## Out-of-scope check

✅ No violations are visible in the PR description. The in-memory Map matches the MVP scope, and no replay or subscriber-side verification is mentioned.

## Test plan coverage

| Test | Covers | Result |
|---|---|---|
| T1, T2 | AC1 | Reported passing |
| T3, T4 | AC2 | Reported passing |
| T5 | AC3 | Reported passing |
| Load test | AC4 | ❌ Not implemented |

- The PR reports 5/5 passing but does not name the tests. Its coverage summary omits HMAC and dead-letter, so confirm T2 and T3 in CI.
- **Test gap decision: option 2, do not accept.** The load test goes into the follow-up story.
- **CSS-layout-dependent gaps:** None.

## NFR check

⚠️ The story says "NFRs: None — reviewed 2026-05-09", but its ACs contain NFRs:

| Implied NFR | Source | Status |
|---|---|---|
| Performance: P99 ≤ 500ms | AC4 | `not-met`, no measurement |
| Security: HMAC-SHA256 signing | AC1 | Partially evidenced by T2; no security review supplied |

**Security points to check, not confirmed defects:**
- **Shared secret:** `WEBHOOK_SECRET` appears to be one secret for all subscribers. If so, any subscriber holding it could forge webhooks to the others.
- **Missing secret:** Confirm that dispatch fails safely if the variable is unset.

## Metric signal

The bundle contains no metric context, so no metric can be named or rated.

- **Signal:** `not-yet-measured`
- **Evidence note:** No metric definition or production delivery data was supplied for ham.9.
- **Date measured:** null

## Source issue closure

Not checked, as no source issue was supplied.

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|---|---|---|
| 1 | Create a story for the AC4 load test: 100 concurrent transitions in the integration environment, with P99 recorded | Engineering | **Yes**, unless formally risk-accepted |
| 2 | Record GAP-1 and the missed W1 commitment in `/decisions` | Product / tech lead | **Yes** |
| 3 | Resolve the AC2 retry count, then align the code, T3 and T4 | Product + engineering | **Yes** |
| 4 | Test AC1 timing and body fields, and verify delivery to a real HTTPS endpoint | Engineering | **Yes** |
| 5 | Add a timeout-path test for AC2 | Engineering | Recommended |
| 6 | Review secret sharing and unset-secret behaviour | Security / engineering | Recommended |
| 7 | Correct the NFR record to include performance and security | Product | No |
| 8 | Link ham.9 to its benefit metric, or confirm there is none | Product | No |

## Completion summary

> **Definition of done: INCOMPLETE ❌**
>
> **ACs satisfied:** 1/4 (2 partial, 1 not satisfied)
> **Deviations:** 4 recorded
> **Test gaps:** 1 planned gap (GAP-1), plus missing assertions for AC1 and AC2
> **Verification strength:** AC2 and AC3 `unit`; AC1 `unit` or `integration-real-code`; AC4 none; 0 `live-verified`; 0 `production-observed`
> **UI-evidence gate:** N/A

**Pipeline state:** Not updated and no artefact saved, as eval mode requires. If recorded later, use `releaseReady: false` and `health: "amber"`, with GAP-1 as the blocker. Do not set `dodStatus: "complete"`.

**Next step:** Do not run `/release` for this story. Complete actions 1–4, then re-run `/definition-of-done`. The feature-level trace and playback checks do not trigger while ham.9 is incomplete.