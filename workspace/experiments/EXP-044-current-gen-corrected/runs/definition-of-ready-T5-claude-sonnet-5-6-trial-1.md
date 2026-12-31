# Definition of Ready: ham.13, real-time payment failure notification service

**Result: ❌ BLOCKED on one hard block (H-ADAPTER).** No AC covers wiring the real Slack sender in `src/server.js`.

> **Story loaded:** Real-time payment failure notification service
> **Review:** PASS, 2026-05-02 (0 HIGH, 0 MEDIUM, 1 LOW acknowledged)
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** 4 scenarios

I took "go" at the story confirmation step.

---

## 1. Contract Proposal

**What will be built**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
- A `defaultSender` that throws `Adapter not wired: notificationSender. Call setNotificationSender() before use.`
- A real Slack webhook sender that rejects on network errors and non-2xx responses, with a request timeout under 5 seconds.
- Startup wiring in `src/server.js` that calls `setNotificationSender` with the real sender.
- Fire-and-forget dispatch with no dropping buffer. Webhook errors are logged to `stderr` with `paymentRef`. The adapter-not-wired error still reaches the caller.

**What will NOT be built**
- Retry or reprocessing of the failed payment, because recovery is manual.
- Notification channels other than Slack.
- Changes to the ham.7 state machine, which is an upstream dependency.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: message content and 5 s delivery | UNIT-1 for channel and payload. Also test the real sender against a local stub endpoint, including the timeout. | unit / integration |
| AC2: failures logged, not propagated | UNIT-2 for network errors. Add a non-2xx case against the stub endpoint. | unit / integration |
| AC3: concurrency | UNIT-3: 20 concurrent calls, all dispatched, caller not blocked over 100 ms per call | unit |
| AC4: unwired sender is visible | UNIT-4, run against a fresh module instance | unit |

**schemaDepends:** `[]`. The dependency on ham.7 is a runtime code dependency, and I identified no `pipeline-state.json` fields that this story needs.

**Assumptions**
- ham.7 is complete.
- The webhook URL comes from configuration and is bound to `#hamilton-ops`. Some Slack webhooks ignore a channel given in the payload, so UNIT-1 alone cannot prove where the message lands.
- The timestamp is generated when `notifyFailover` is called.

**Estimated touch points**
- **Files:** `src/payments/notification-service.js`, `src/server.js`, a Slack sender module and tests (paths to be confirmed)
- **Services:** payment processing application
- **APIs:** Slack incoming webhook

## 2. Contract Review

✅ **No mismatch between the proposal and the four ACs.** The proposal includes `server.js` wiring because the Architecture Constraints require it, but no AC or test covers it. H-ADAPTER catches this below.

AC2 and AC4 are compatible only if webhook failures are swallowed and the not-wired error is not. A blanket `catch` would pass UNIT-2 and fail UNIT-4.

## 3. Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | Named persona: payments operations engineer |
| H2 At least 3 ACs in GWT | PASS | 4 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to UNIT-4 |
| H4 Out of scope | PASS | Populated |
| H5 Named metric | PASS | M2 |
| H6 Complexity | PASS | 2 |
| H7 No unresolved HIGH findings | PASS | 0 HIGH |
| H8 No uncovered ACs | PASS | See test gaps below |
| H8-ext Schema dependencies | PASS | `schemaDepends: []`, so there are no fields to check |
| H9 Architecture constraints | PASS | Populated, no HIGH findings |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | "NFRs: None — reviewed 2026-05-01" |
| H-NFR2 Compliance sign-off | PASS | No compliance NFRs declared |
| H-NFR3 Data classification | N/A | No NFR profile, as NFRs are declared None |
| H-NFR-profile | Skipped | NFRs are None |
| H-GOV | PASS | Two named approvers. See note below. |
| **H-ADAPTER** | **FAIL** | No AC scopes the production wiring |
| H-INF | Skipped | No `hasInfraTrack` flag supplied; assumed absent |
| H-MIG | Skipped | No `hasMigrationTrack` flag supplied; assumed absent |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag supplied; assumed absent |

**H-GOV note (M1 signal: role unverified):** Neither "Head of Platform Engineering" nor "CTO" is clearly a non-engineering role. They are leadership roles rather than the engineer roles the check rejects, so it passes. I judged this from the extract, not the file itself.

| Warning | Result |
|---|---|
| W1 NFRs | No warning: explicitly None (but see below) |
| W2 Scope stability | No warning: Stable |
| W3 MEDIUM findings | No warning: none |
| W4 Domain expert review of script | No warning: payments operations lead |
| W5 UNCERTAIN test gaps | No warning: none listed |

## 4. ❌ BLOCKED: 1 hard block failed

> **H-ADAPTER FAIL:** adapter `setNotificationSender` is introduced by this story but no AC scopes its production wiring in server.js (or equivalent). Add a wiring AC before sign-off.

The throwing default is correctly specified. Without a wiring AC, though, all four tests can pass while production never sends a Slack message.

**Fix**

1. Add this AC to the story:
   > **AC5:** Given the application is started through `src/server.js` with the Slack webhook configured, when startup completes, then `setNotificationSender` has been called with the real Slack webhook sender, and a call to `notifyFailover` uses that sender and not `defaultSender`.
2. Add a failing test (UNIT-5 or an integration test) that exercises the real startup wiring without injecting a mock through the test itself.
3. Add verification scenario 5 and have the payments operations lead review it.
4. In the implementation plan, make the wiring a separate task from the notification module.
5. Re-run /definition-of-ready.

You also need to decide what happens if the webhook configuration is missing at startup. I recommend a loud startup error, but whether it should stop a payments server from starting is your call.

## 5. Coding Agent Instructions

**Not issued.** Do not dispatch ham.13 until H-ADAPTER passes.

---

## Worth fixing in the same pass (non-blocking)

- **Non-2xx test:** AC2 names non-2xx responses, but UNIT-2 only covers a network error. A sender using `fetch` would not reject on non-2xx by default.
- **Slack rate limits:** AC3 requires dispatch without loss, but Slack can reject bursts with HTTP 429. Under AC2 those alerts would be logged and lost, which threatens M2. Decide whether notification retry is in scope.
- **Call site:** No AC says the payment pipeline or ham.7's failover event actually calls `notifyFailover`. Confirm which story owns that.
- **NFRs:** "None" sits oddly with the 5 s and 100 ms limits and with sending payment references to Slack. Consider an NFR profile with a data classification.
- **Flaky timing (LOW-1):** Use a sender that stays pending until the test releases it, instead of relying on the 10 ms delay.

## State update: not written

I have no file access here, so nothing was saved: no DoR artefacts, pipeline state, timing record or capture log. Apply this to the ham.13 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H-ADAPTER: no AC scopes production wiring of setNotificationSender in src/server.js",
  "updatedAt": "2026-12-31"
}
```

The oversight level was not determined because the parent epic wasn't included. Check it before any future dispatch.