# Definition of Done: apk.2 API key rotation endpoint

**Verdict: ❌ INCOMPLETE, not release-ready**

All 7 planned tests pass, but **NFR-2 (PCI DSS log scrubbing) has no evidence**. There is no test, no record of the manual log check promised at DoR, and no RISK-ACCEPT. This blocks release until it is resolved.

**PR:** #231, merged 2026-05-15 | **Reviewer:** @alex.chen (tech lead) | **DoD date:** 2026-12-31
**ACs:** 3 | **Planned tests:** 7

**Basis:** I assessed the inline bundle only. I have not seen the diff, test code, CI run or logs. No one could reply, so I took the recommended option at each decision point and marked it below.

## Entry conditions

| Check | Result |
|---|---|
| PR merged | ✅ 2026-05-15 |
| Story, test plan and DoR present | ✅ DoR verdict PROCEED, with W2 acknowledged |
| Source issue closure | Not checked: the story names no source issue |

## AC coverage

The PR does not say whether the tests use mocks, so I tagged them conservatively as `unit`.

| AC | Status | Evidence | Strength | Gap |
|---|---|---|---|---|
| **AC1:** new key issued, old key rejected within 5s | ⚠️ | T1, T2 pass | `unit` | Rejection on *any* later API call is not confirmed in a running environment. |
| **AC2:** 429 after 3 rotations in 60s | ✅ | T3, T4 pass (also T7) | `unit` | The test names don't show that the `error`/`retryAfter` body and "no rotation occurs" are asserted. Confirm in `rotate.test.js`. |
| **AC3:** atomic rotation under concurrency | ⚠️ | T5, T6 pass | `unit` | See below. |

**AC3 concerns to confirm in code:**
- **Lock scope:** the PR describes an "async lock on the key index". If this is in-process, it does not guarantee atomicity across multiple server instances.
- **Grace period:** the PR says old keys are invalidated by removal from the active-key index, but also claims a grace period. Confirm how an old key stays valid during that window.

**UI-evidence gate:** N/A, no browser-observable ACs.

**Decision taken:** create follow-ups for AC1 and AC3. The tests pass, so this is an evidence gap, not a known defect.

## Out-of-scope check

✅ The PR description shows no sign of key expiry, multiple active keys, notifications (apk.5) or admin-forced rotation (apk.6).

## Test plan coverage

| Item | Result |
|---|---|
| T1–T7 | ✅ 7/7 implemented and passing, per the PR |
| **GAP-1: NFR-2 log scrubbing** | ❌ No test, and not RISK-ACCEPTed |
| CSS-layout-dependent gaps | None |

**Decision taken:** do not accept GAP-1. Create a follow-up to implement the test.

## NFR check

| NFR | Status | Evidence |
|---|---|---|
| **NFR-1:** rate limit of 3 per 60s per consumer | ✅ Met | T7 passes, using a sliding window limiter. If its state is held per instance, the effective limit rises with instance count, so confirm shared storage. |
| **NFR-2:** no key material in logs | ❌ **Not met: no evidence** | See below. |

### NFR-2 compliance finding

- **The DoR commitment has no recorded outcome.** The operator noted "will verify logs manually before DoD", and nothing supplied shows this happened.
- **The PR does not mention it.** "All ACs and NFR-1" were verified, with NFR-2 omitted. The security notes cover key generation and invalidation, not logging.
- **Tech lead approval is not compliance sign-off.** It does not refer to NFR-2 or GAP-1.
- **Exposure may already exist.** The code merged over seven months ago. If it was deployed, existing logs need checking as well as current behaviour.
- **The clause mapping needs review.** PCI DSS 3.4 concerns PAN, and applying it to API keys is the story's own interpretation. A compliance owner should confirm the right clause. The requirement to keep keys out of logs stands either way.

**Decision taken:** record as "not addressed" and block release. I did not choose RISK-ACCEPT because that needs a named, accountable human.

## Metric signal

**Not assessed.** The bundle contains no metric context, so I have not assigned a signal. Identify any metric that lists apk.2 as a contributing story and record its signal.

## Deviations

1. **NFR-2 shipped unverified**, with GAP-1 neither closed nor risk-accepted (high).
2. **The DoR W2 commitment** has no recorded outcome (high, process).
3. **AC1 and AC3** lack evidence from a running environment (medium).

## Follow-up actions

| # | Action | Suggested owner | Blocks release? |
|---|---|---|---|
| 1 | Inspect logs around real rotations, including access logs, auth headers, request/response bodies and error traces. Old keys must not appear at INFO or above, and new keys must not appear at any level. Record the evidence. | Engineering/security | **Yes** |
| 2 | Search retained logs since deployment. If keys are found, treat it as a security incident: purge the logs and rotate affected keys that are still active. | Security | **Yes**, if deployed |
| 3 | Add an automated test that captures log output during successful, rate-limited and failed rotations, and asserts no key material appears. | Engineering | **Yes** |
| 4 | Confirm the PCI clause and obtain documented compliance sign-off. | Compliance | **Yes** |
| 5 | Run a live check of AC1 and AC3 with concurrent requests across instances. Confirm the lock scope, grace period and rate limiter storage. | Engineering | **Yes** |
| 6 | Confirm the AC2 response body and "no rotation" assertions, adding them if missing. | Engineering | No |
| 7 | Supply the metric context and record the signal. | Product | No |

## Completion summary

> **Definition of done: INCOMPLETE ❌**
>
> **ACs satisfied:** 1/3 fully verified; the other 2 pass tests but need live evidence
> **Deviations:** 3 recorded
> **Test gaps:** 1 (GAP-1, compliance, high risk)
> **Verification strength:** 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed
> **UI-evidence gate:** N/A

**Next step:** do not run `/release`. Complete actions 1–5, then re-run `/definition-of-done`. I could not check whether the feature's other stories are complete, so the `/trace` check remains outstanding.

**Pipeline state:** not updated and no artefact saved, as required for an inline run. When this is recorded, use `releaseReady: false`, `health: "amber"`, the NFR-2 guardrail as `not-met`, and NFR-2 as the `blocker`.