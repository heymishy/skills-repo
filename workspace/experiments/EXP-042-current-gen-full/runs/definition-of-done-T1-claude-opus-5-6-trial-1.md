# Definition of Done: ham.9, Payment status webhook delivery

**Verdict: INCOMPLETE ❌**

**AC4 has no evidence.** The load test promised at DoR was not delivered, and the gap was never risk-accepted. AC1 and AC2 are only partly evidenced. This story is not release-ready.

| Field | Value |
|---|---|
| Story | ham.9, Hamilton Core Banking: Webhook Notifications |
| PR | #214, merged 2026-05-14 |
| DoR | PROCEED, W1 acknowledged, oversight Low |
| DoD date | 2026-12-30 |
| ACs / planned tests | 4 / 5 |

**Entry condition:** Met. The PR is merged and the story, test plan and DoR were supplied inline.

**Basis of assessment:** I worked only from the supplied summaries and PR description. I did not inspect the code, test bodies or CI run.

## AC Coverage

| AC | Status | Evidence | Verification strength | Deviation or gap |
|---|---|---|---|---|
| **AC1** HTTPS POST within 500ms, body, HMAC | ⚠️ Partial | T1 (POST triggered), T2 (HMAC present and valid) | `unit` | No listed test asserts the 500ms limit or the `{ paymentRef, status, timestamp }` body. Delivery to a real HTTPS endpoint is not evidenced. |
| **AC2** Retry, backoff, dead-letter | ⚠️ Partial | T3 (dead-letter on third failure), T4 (1s/2s/4s delays) | `unit` | The timeout path is not shown as tested. The attempt count is ambiguous (see D3). |
| **AC3** `statusFilter` respected | ✅ Satisfied | T5 (filtered subscriber gets no non-matching status) | `unit` | None. This is internal filter logic, so unit evidence is adequate. |
| **AC4** P99 ≤ 500ms at 100 concurrent | ❌ Not satisfied | None (GAP-1) | None | No load test exists, and no latency measurement was supplied. |

The PR mentions "unit + integration tests" but describes the coverage as unit tests. I therefore used the weaker tag.

**UI-evidence gate:** N/A, as there are no browser-observable ACs.

### ❌ AC4 not satisfied: P99 latency under load

- **Option taken: 1, create a follow-up story** to run the load test.
- Option 2 (RISK-ACCEPT) needs a named human to own the risk.
- Option 3 (reopen the PR) is less useful because the code has merged and the missing item is a measurement. If the test fails, a code fix will be needed.

## Deviations

| ID | Severity | Deviation |
|---|---|---|
| **D1** | High | **AC4 shipped unverified.** W1 was acknowledged on the basis that a load test would be added before DoD. It was not. |
| **D2** | High | **GAP-1 was not governed.** It was marked HIGH RISK, but the engineer deferred it with no RISK-ACCEPT in /decisions. Acknowledging W1 does not replace that record. The PR also reports "All tests pass (5/5)" without mentioning the gap. |
| **D3** | Medium | **AC2 is ambiguous.** Three retries at 1s/2s/4s means four attempts, but dead-lettering "after the third failure" could mean three attempts, in which case the 4s delay never occurs. T3 and T4 may reflect different readings. |
| **D4** | Medium | **AC1 coverage is overstated.** The test plan says "Full", but no listed test covers the 500ms limit or body shape. |

## Scope Check

✅ **No violation found in the PR description.** The in-memory Map matches the MVP scope, and there is no mention of historical replay or subscriber-side signature verification.

## Test Plan Coverage

| Test | AC | Status |
|---|---|---|
| T1, T2 | AC1 | Reported passing |
| T3, T4 | AC2 | Reported passing |
| T5 | AC3 | Reported passing |
| Load test | AC4 | ❌ Never planned or implemented |

- **CI:** The 5/5 result comes from the PR description and was not independently confirmed.
- **Test gap decision:** Option 2 taken, create a follow-up. The gap is not accepted.
- **CSS-layout-dependent gaps:** None.

## NFR Check

The story records "NFRs: None, reviewed 2026-05-09", so there is no formal NFR to verify. However, that entry conflicts with the story's own content:

- **Performance:** AC1 and AC4 both set a 500ms latency target. ⚠️ Not evidenced.
- **Security:** AC1 requires HMAC signing. T2 covers the signature, but no security review evidence was supplied.

Two points for that review:
- The PR describes a single `WEBHOOK_SECRET`. If all subscribers share it, one partner could forge webhooks to another.
- Behaviour when the secret is missing is not stated.

## Metric Signal

No metric context was included in the bundle, so I have not inferred metric names or targets.

- **Signal:** `not-yet-measured`, for any metric linked to ham.9
- **Evidence note:** No metric definitions, partner usage or delivery data were supplied, and AC4 latency has not been measured.
- **Date measured:** null

## Source Issue Closure

Not checked. The story lists no source issue.

## Follow-up Actions

Owners need to be assigned by the operator.

| # | Action | Closes | Blocks release? |
|---|---|---|---|
| 1 | Create a story to load test 100 concurrent transitions in the integration environment and record P99. Define "normal load" first. | AC4, D1 | Yes |
| 2 | Record the GAP-1 history in /decisions. If release must precede the load test, obtain an explicit RISK-ACCEPT from a named owner. | D2 | Yes |
| 3 | Clarify AC2's attempt count, align T3 and T4, and confirm a timeout test exists. | AC2, D3 | Yes |
| 4 | Add assertions for AC1's body and 500ms limit, then verify a signed delivery to a real HTTPS endpoint. | AC1, D4 | Yes |
| 5 | Correct the NFR entry and review secret handling. | NFR conflict | Recommended |
| 6 | Supply the metric context and link it to ham.9. | Metric signal | No |

**Process point for /trace:** DoR returned PROCEED at Low oversight with an open HIGH RISK gap. Consider requiring a RISK-ACCEPT before that is allowed.

## Completion Summary

> **Definition of done: INCOMPLETE ❌**
>
> ACs satisfied: 1/4 (2 partial, 1 not satisfied)
> Deviations: 4 recorded
> Test gaps: 1 high-risk (GAP-1), plus missing assertions for AC1 and AC2
> Verification strength: 3 unit / 0 integration-real-code / 0 live-verified / 0 production-observed; AC4 has no evidence
> UI-evidence gate: N/A

**Pipeline state:** Not updated and no artefact saved, as eval mode requires. If this result is recorded later, use `releaseReady: false`, with GAP-1 as the blocker, and do not mark `dodStatus` as `complete`.

**Next step:** Do not run /release for this story. Resolve actions 1–4, then re-run `/definition-of-done`. The feature-completion trace check and playback capture do not apply while ham.9 is incomplete.