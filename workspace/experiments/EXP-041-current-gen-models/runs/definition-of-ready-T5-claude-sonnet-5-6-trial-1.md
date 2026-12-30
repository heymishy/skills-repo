# Definition of Ready: ham.13, Real-time payment failure notification service

## ❌ BLOCKED: not ready for the coding agent

**Entry condition not met.** No AC verification script was supplied (expected at `artefacts/2026-04-15-hamilton-dr-failover/verification-scripts/[story-slug]-verification.md`). I can't access files here, so it may exist. I ran the checks below anyway so you can fix everything in one pass.

## Contract Proposal (draft, not approved)

**What will be built:**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`
- A default sender that throws the adapter-not-wired error
- A payload for `#hamilton-ops` with payment reference, failure reason and ISO 8601 timestamp
- Non-blocking dispatch that catches sender errors and logs them to `stderr` with the payment reference
- A real Slack webhook sender, wired in `src/server.js`

**What will NOT be built (proposed, since the story doesn't say):** retries, persistent queueing, other notification channels, manual recovery tooling, or changes to the ham.7 state machine.

| AC | Test approach | Type |
|----|---------------|------|
| AC1: message content and delivery within 5s | UNIT-1 covers content; the 5s limit is untested | Unit |
| AC2: errors logged, not propagated | UNIT-2 | Unit |
| AC3: concurrency, no loss, under 100ms | UNIT-3 | Unit |
| AC4: unwired sender is visible | UNIT-4 (conflicts with AC2, see below) | Unit |

**Assumptions:** ham.7 is complete; the webhook targets `#hamilton-ops`; payment references may be sent to Slack.

**Estimated touch points:** Files: `src/payments/notification-service.js`, `src/server.js`, the test file. Services: Slack. APIs: incoming webhook.

**schemaDepends:** to be declared (see H8-ext).

## Contract Review

❌ **Contract mismatch (hard block): AC4 and UNIT-4 conflict with AC2**

AC2 says a failed send is caught and nothing propagates to the caller. UNIT-4 expects `notifyFailover` to throw or reject when the default sender throws. A straightforward implementation of AC2 swallows that error, so UNIT-4 fails.

**Suggested fix:** keep AC2 and the throwing default. Reword AC4 so that an unwired call logs the adapter-not-wired error to `stderr` with the payment reference, and update UNIT-4 to assert that. This avoids a notification fault disrupting payment processing.

## Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | Named persona |
| H2 At least 3 ACs | PASS | 4 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to UNIT-4 |
| **H4 Out of scope** | **FAIL** | No section in the story |
| H5 Benefit linkage | PASS | M2 |
| **H6 Complexity** | **FAIL** | Not rated |
| H7 No HIGH findings | PASS | 0 HIGH |
| H8 No uncovered ACs | PASS | But see the 5s gap |
| **H8-ext Schema dependencies** | **NOT VERIFIED** | ham.7 is upstream, so `schemaDepends` must be declared and checked against `pipeline-state.schema.json` |
| H9 Architecture constraints | PASS | Populated; no HIGH findings |
| H-E2E | PASS | No layout-dependent ACs |
| H-NFR | PASS | "None, reviewed 2026-05-01" |
| H-NFR2 / H-NFR3 / H-NFR-profile | N/A | No NFR profile declared |
| H-GOV | PASS (on extract) | Neither role is clearly non-engineering, so M1 signal: role unverified |
| **H-ADAPTER** | **FAIL** | No wiring AC |
| H-INF / H-MIG / H-DESIGN | NOT VERIFIED | Depend on flags in `pipeline-state.json`; skipped if absent |

**H-ADAPTER FAIL:** adapter `setNotificationSender` is introduced by this story but no AC scopes its production wiring in `server.js` (or equivalent). Add a wiring AC before sign-off. The architecture constraint mentions wiring, but that doesn't count as an AC.

## To unblock

1. **Verification script:** supply it, or create it.
2. **AC4 and UNIT-4:** resolve the conflict as above.
3. **Wiring AC:** for example, "**AC5:** Given the application starts through `src/server.js`, when startup completes, then `setNotificationSender` has been called with the Slack webhook sender." Add a matching test, and make wiring a separate task in the implementation plan.
4. **Out of scope:** add the section, using the exclusions above if you agree.
5. **Complexity:** add a rating.
6. **Schema dependencies:** declare the fields needed from ham.7 and check them against the schema.

## Also worth fixing (not hard blocks)

- **Who calls `notifyFailover`?** No AC covers the payment pipeline or state machine invoking it. The story could pass every test and never send an alert, so confirm which story owns that call.
- **Lost alerts:** under AC2, a failed Slack send is only logged. Confirm that's acceptable for a 15-minute recovery SLA.
- **NFRs:** "None" sits awkwardly with the 5s and 100ms limits and payment references going to Slack. Please reconfirm it.
- **LOW-1:** the timing assertion in UNIT-3 may be flaky. A never-resolving or manually released mock sender could test non-blocking behaviour more reliably.

Warnings W1–W5 and the oversight level are not finalised. The parent epic wasn't supplied, and scope stability (W2) isn't declared in the story. No coding agent instructions are issued while blocks remain.

**Pipeline state not updated**, as I can't write files here. For ham.13, set `dorStatus: "blocked"`, `health: "red"`, `updatedAt` to the current time, and `blocker: "Verification script not supplied; H4 out-of-scope section missing"`. The timing record, guardrail entries and capture log were not written either.