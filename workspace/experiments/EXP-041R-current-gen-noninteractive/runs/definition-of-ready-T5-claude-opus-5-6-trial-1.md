# Definition of Ready: ham.13 - Real-time payment failure notification service

> **Story loaded:** Real-time payment failure notification service
> **Review:** PASS, 2026-05-02 (0 HIGH, 0 MEDIUM, 1 LOW)
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** not included, assumed to exist and pass
>
> Non-interactive run: proceeding as "go".

**Result: ❌ BLOCKED.** There is one contract mismatch and four failed hard blocks. The coding agent should not be assigned.

---

## 1. Contract Proposal

**What will be built:**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`
- A `defaultSender` that throws the adapter-not-wired error
- A payload with channel `#hamilton-ops`, payment reference, failure reason and ISO 8601 timestamp
- Non-blocking dispatch that catches delivery failures and logs them to `stderr` with the payment reference
- A real Slack webhook sender that treats non-2xx responses as errors, wired in `src/server.js` at startup

**What will NOT be built** (my proposal, as the story has no out-of-scope section):
- Retry or durable queuing of failed notifications, because AC2 specifies fire-and-forget
- Changes to the ham.7 state machine, which is a separate upstream story
- Automated payment recovery, because the story only supports manual recovery

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: Slack message with correct payload within 5s | UNIT-1, mock sender payload assertion | unit |
| AC2: delivery errors logged, not propagated | UNIT-2, throwing mock sender | unit |
| AC3: concurrent calls, no loss, ≤100ms blocking | UNIT-3, 20 concurrent calls | unit |
| AC4: unwired sender fails visibly | UNIT-4, no sender injected | unit |
| Production wiring in `src/server.js` | **No AC and no test** | none |

**Assumptions:**
- ham.7 is complete and emits failover events with a payment reference and reason.
- The payment pipeline's call to `notifyFailover` is delivered elsewhere. The story does not say where.
- The webhook URL comes from secret configuration, not source code.

**Estimated touch points:**
- **Files:** `src/payments/notification-service.js`, `src/server.js`, a Slack sender module (path not specified), test file
- **Services:** Slack
- **APIs:** Slack incoming webhook

**schemaDepends:** not declared, because the story names no fields (see H8-ext).

---

## 2. Contract Review

> ❌ **Contract mismatch - hard block**
> **AC:** AC2 and AC4
> **Proposed approach:** `notifyFailover` catches sender errors, logs them and lets nothing propagate.
> **Issue:** UNIT-4 requires `notifyFailover` to throw or reject when the sender is unwired. That error comes from the sender, so AC2's catch would swallow it. Without an explicit exception, UNIT-4 fails or AC2 is broken.
>
> **Recommended fix:** limit AC2 to delivery failures (network error or non-2xx). State in AC4 that the adapter-not-wired error is not caught and rejects to the caller.

AC1 and AC3 have no direct contradiction, but their tests have gaps (see W5). The checklist below was still run so that all the blockers can be fixed in one pass.

---

## 3. Checklist

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format, named persona |
| H2 | ✅ PASS | 4 Given / When / Then ACs |
| H3 | ✅ PASS | Each AC maps to one test |
| **H4** | ❌ **FAIL** | No out-of-scope section |
| H5 | ✅ PASS | References M2 |
| **H6** | ❌ **FAIL** | No complexity rating |
| H7 | ✅ PASS | 0 HIGH findings |
| H8 | ✅ PASS | No wholly uncovered AC; partial gaps under W5 |
| **H8-ext** | ❌ **FAIL** | Upstream ham.7 is listed, but there is no `schemaDepends` declaration |
| H9 | ✅ PASS | Constraints populated, no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "None — reviewed 2026-05-01" |
| H-NFR2 | ✅ N/A | No compliance NFR declared |
| H-NFR3 | ✅ N/A | No NFR profile required |
| H-NFR-profile | ✅ Skipped | NFRs are "None" |
| H-GOV | ✅ PASS | Two named approvers; see note |
| **H-ADAPTER** | ❌ **FAIL** | `setNotificationSender` has no production wiring AC |
| H-INF | ➖ Not triggered | No `hasInfraTrack` flag in supplied material |
| H-MIG | ➖ Not triggered | No `hasMigrationTrack` flag in supplied material |
| H-DESIGN | ➖ Not triggered | No `hasDesignSystemTrack` flag in supplied material |

**H-GOV note:** Marcus Webb (CTO) is an executive approver, so I did not treat the entries as engineer-only. Neither he nor Sarah Chen is clearly non-engineering, so record the M1 signal as **role unverified for independent sign-off quality**.

**Track flags:** the pipeline-state entry was not supplied. Confirm the three flags on re-run.

### Warnings

These do not need acknowledgement until the blocks clear. No RISK-ACCEPT has been logged.

| # | Status | Detail |
|---|--------|--------|
| W1 | ✅ Clear | NFRs explicitly None. However, AC1 and AC3 contain performance targets, so reconsider that declaration. |
| W2 | ⚠️ Open | Scope stability is not declared |
| W3 | ✅ Clear | No MEDIUM findings |
| W4 | ⚠️ Unconfirmed | No evidence of domain expert review of the verification script |
| W5 | ⚠️ Open | Test gaps listed below |

**W5 test gaps:**
- **AC1:** UNIT-1 does not check the 5-second limit.
- **AC2:** UNIT-2 covers a network error, but not a non-2xx response.
- **AC3:** the mock cannot show Slack rate limiting. Incoming webhooks are limited to roughly one message per second, so a burst of 20 could return 429s. AC2 would then log and drop those messages, conflicting with AC3's "no message loss" and AC1's 5 seconds. A DR failover is when such a burst is likely.
- **LOW-1:** the 100ms assertion in UNIT-3 may be flaky in CI.

**Recommendation:** resolve all three open warnings rather than accept the risk. For AC3, consider one aggregated message per burst, or define the behaviour on a 429.

---

## 4. Verdict

> ❌ **BLOCKED - 4 hard blocks failed, plus 1 contract mismatch**
>
> **Contract mismatch (AC2 / AC4):** error handling is contradictory.
> Fix: apply the AC2 and AC4 wording below.
>
> **H4 Out of scope:** section is missing.
> Fix: add the section below, amended as needed.
>
> **H6 Complexity:** rating is missing.
> Fix: the story author adds a rating using the team's scale.
>
> **H8-ext FAIL:** ham.7 is upstream, but `schemaDepends` is not declared.
> Fix: list the pipeline-state fields this story relies on and check each against `pipeline-state.schema.json`. If the dependency is only on runtime events, have the author confirm that and record `schemaDepends: []`.
>
> **H-ADAPTER FAIL:** adapter `setNotificationSender` is introduced by this story but no AC scopes its production wiring in `src/server.js`. The Architecture Constraints mention it, but that is not a testable AC.
> Fix: add AC5 and a matching test. The implementation plan must also list wiring as a separate task from the handler. The throwing-stub requirement is already met.

### Draft story changes

```markdown
**AC2:** Given a wired sender whose Slack webhook call fails (network error or
non-2xx response), when `notifyFailover` is called, then the error is caught and
logged to `stderr` with the payment reference, and no exception propagates.

**AC4:** Given `setNotificationSender` has not been called, when `notifyFailover`
is called, then it rejects with the "Adapter not wired: notificationSender" error.
This configuration error is not caught by the AC2 delivery-failure handling.

**AC5:** Given the application starts through `src/server.js`, when startup
completes, then `setNotificationSender` has been called with the real Slack
webhook sender, and a subsequent `notifyFailover` call uses that sender
rather than `defaultSender`.

## Out of Scope
- Retry or durable queuing of failed notifications
- Changes to the ham.7 payment status state machine
- Automated payment recovery
```

**Tests to add or change:**
- **UNIT-2:** add a non-2xx case.
- **UNIT-4:** assert rejection with the exact adapter-not-wired error.
- **INT-1 (AC5):** start the app with a stubbed webhook endpoint and assert that `notifyFailover` reaches it.

Also name the story that delivers the pipeline's call to `notifyFailover`, or add it here. Without that call, no notifications are sent and M2 does not move.

**Oversight level:** undetermined, because the parent epic was not included. Read it from `ham-epic-3-notification.md` on re-run.

---

## 5. Coding Agent Instructions

**Withheld.** This block is only issued when all hard blocks pass.

---

## State update

**Pipeline state has not been updated.** I have no file access in this run, so no DoR artefact, timing record or capture-log entry was written either. Apply this to the ham.13 entry in `.github/pipeline-state.json`, adding `updatedAt` at the time of writing:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "Contract mismatch: AC2 swallows the adapter-not-wired error that AC4/UNIT-4 requires to surface. Also failing: H4, H6, H8-ext, H-ADAPTER"
}
```

**Next step:** update the story and test plan, re-run `/review` because the ACs have changed, then re-run `/definition-of-ready`.