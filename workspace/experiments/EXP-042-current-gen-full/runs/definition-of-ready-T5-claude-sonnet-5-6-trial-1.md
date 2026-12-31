# Definition of Ready: ham.13, Real-time payment failure notification service

**❌ BLOCKED: 3 hard blocks failed (H4, H6, H-ADAPTER).** All three are fixable by editing the story, and suggested text is below. Don't assign it to the coding agent yet.

## Contract Proposal

**What will be built**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
- A default sender that throws `Adapter not wired: notificationSender. Call setNotificationSender() before use.`
- A real Slack webhook sender that posts to `#hamilton-ops` and rejects on non-2xx responses.
- Wiring of that sender in `src/server.js`.
- Non-blocking dispatch. Send failures are logged to `stderr` with `paymentRef`, but the adapter-not-wired error still reaches the caller.

**What will NOT be built** (proposed, as the story has no out-of-scope section)
- Retries, queuing or persistence of failed notifications.
- Manual recovery procedures or tooling.
- Other channels, such as email, SMS or paging.
- Changes to the ham.7 state machine.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: message content, within 5s | UNIT-1 for payload. Add a timed check against a test Slack webhook for delivery and the 5s limit | Unit + integration |
| AC2: failures logged, not thrown | UNIT-2 for network error. Add a non-2xx test on the real sender | Unit |
| AC3: concurrency, under 100ms | UNIT-3 with 20 calls, using a sender held unresolved until after the caller returns | Unit |
| AC4: unwired module is visible | UNIT-4 on a freshly loaded module | Unit |

**Assumptions**
- The webhook URL comes from configuration and targets `#hamilton-ops`.
- The adapter-not-wired error is not a "Slack webhook call failure" under AC2, so it may propagate.
- ham.7 is complete.

**Estimated touch points**
- **Files:** `src/payments/notification-service.js`, a Slack sender (proposed `src/payments/slack-sender.js`), `src/server.js`, tests
- **Services:** Slack
- **APIs:** Slack incoming webhook

`schemaDepends: []` (the ham.7 dependency is on runtime events; I found no `pipeline-state` fields that this story relies on)

## Contract Review

✅ **No mismatch between the proposal and the ACs.** The test plan is weaker than the ACs in these places:

- **AC1:** UNIT-1 doesn't check the 5-second limit or real delivery.
- **AC2:** UNIT-2 covers network errors but not non-2xx responses.
- **AC3:** With a 10ms mock delay, a blocking implementation could still pass the 100ms assertion. LOW-1 suggests dropping the timing assertion, but that would leave "caller is not blocked" untested. Holding the sender unresolved tests it without relying on a slow delay.
- **AC2 and AC4:** A simple `try/catch` satisfies UNIT-2 but swallows the unwired error, failing UNIT-4. The contract handles this, and AC2 should say so explicitly.

## Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | Named persona |
| H2 At least 3 Given/When/Then ACs | PASS | 4 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to 4 |
| **H4 Out-of-scope populated** | **FAIL** | Section is absent |
| H5 Named metric | PASS | M2 |
| **H6 Complexity rated** | **FAIL** | No rating |
| H7 No unresolved HIGH findings | PASS | 0 HIGH |
| H8 No uncovered ACs | PASS | Partial gaps noted above |
| H8-ext Schema dependencies | PASS | Empty declaration, nothing to check |
| H9 Architecture constraints | PASS | Populated |
| H-E2E Layout-dependent ACs | PASS | None |
| H-NFR NFR profile or "None" | PASS | "None — reviewed 2026-05-01" |
| H-NFR2 Compliance sign-off | PASS | No compliance NFRs declared |
| H-NFR3 Data classification | N/A | NFRs declared as None |
| H-NFR-profile | SKIPPED | NFRs declared as None |
| H-GOV Named approval | PASS | Sarah Chen and Marcus Webb. M1 signal: neither role is clearly non-engineering |
| **H-ADAPTER Adapter wiring** | **FAIL** | No AC covers wiring in `server.js` |
| H-INF / H-MIG / H-DESIGN | SKIPPED | Assumed no infra, migration or design tracks |

**Result:** 12 passed, 3 failed, 5 skipped or N/A.

### Fixes

**H-ADAPTER:** `setNotificationSender` is wired only in Architecture Constraints, not in an AC. Add this, with a matching test:
> **AC5:** Given the application is started through `src/server.js` with a Slack webhook configured, when startup completes, then `setNotificationSender` has been called with the real Slack sender, and `notifyFailover` posts to `#hamilton-ops` with no further setup.

The implementation plan must also list this wiring as a separate task.

**H4:** Add an `Out of scope` section, using the exclusions in the contract if you agree with them.

**H6:** Add a complexity rating. I suggest medium, given the external integration and the error-handling distinction.

### Also resolve before re-running

**Who calls `notifyFailover`?** The story says the payment pipeline consumes it, but no AC or touch point connects a failover event to that call. The service could pass every test and never send a notification, leaving M2 unmoved. Either add an AC here or name the story that does it and list it as out of scope.

### Warnings (not acknowledged, since the story is blocked)
- **W2:** Scope stability is not declared. Add it to the story.
- **W4:** Nothing shown confirms that a domain expert reviewed the verification script. Ask a payments operations engineer to review it.
- **W1, W3:** Clear. **W5:** Assumed clear, as the gap table isn't in the extract.

It's also worth revisiting "NFRs: None". The 5-second and 100ms limits are performance requirements, and payment references in Slack may need a data classification.

**Oversight level:** not determined, because the epic wasn't included. I recommend treating it as High until you confirm, as this is core banking failover.

## Coding Agent Instructions

**Not issued.** This block is produced only when all hard blocks pass.

## Pipeline state

**Pipeline state has not been updated**, as I can't read or write files here. No DoR artefact, contract file, timing record, guardrail entry or capture-log note was saved either. Apply this to the ham.13 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H4: story has no out-of-scope section",
  "updatedAt": "2026-12-30T00:00:00Z"
}
```

**Next step:** make the three fixes, settle the caller question, then re-run `/definition-of-ready`.