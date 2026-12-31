# Definition of Ready: ham.13, Real-time payment failure notification service

**Result: ❌ BLOCKED.** Three hard blocks failed (H4, H6, H-ADAPTER).

**Story loaded:** ham.13. **Review:** PASS, 2026-05-02. **Test plan:** 4 tests covering 4 ACs. **Verification script:** not included, so assumed to exist. I took "go" at the confirmation step.

---

## Contract Proposal

**What will be built**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
- A `defaultSender` that throws `Adapter not wired: notificationSender. Call setNotificationSender() before use.`
- A payload for `#hamilton-ops` containing the payment reference, failure reason and ISO 8601 timestamp.
- Non-blocking dispatch with no dropping buffer. Delivery errors are caught and logged to `stderr` with the payment reference.
- The adapter-not-wired error is **not** caught. It reaches the caller.
- A real Slack webhook sender that rejects on network errors and non-2xx responses, wired in `src/server.js` as a separate task.

**What will NOT be built** (proposed, as the story has no out-of-scope section)
- Retry, persistent queueing or replay of failed notifications.
- Initiating or automating manual recovery.
- Channels other than `#hamilton-ops`.
- Changes to the ham.7 state machine.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: message with correct content within 5 s | UNIT-1 with mock sender; add a real-sender test with stubbed HTTP, including timeout | unit |
| AC2: failures logged, not propagated | UNIT-2 (network error); add a non-2xx case | unit |
| AC3: no loss, caller blocked ≤100 ms | UNIT-3, 20 concurrent calls | unit |
| AC4: unwired module fails visibly | UNIT-4 on a freshly loaded module | unit |

**Assumptions**
- ham.7 is complete.
- The webhook URL comes from configuration.
- "Without message loss" means every call is handed to the sender, not guaranteed delivery by Slack.

**Estimated touch points**
- **Files:** `src/payments/notification-service.js`, `src/server.js`, test files
- **Services:** Slack
- **APIs:** Slack incoming webhook

**schemaDepends:** `[]`. The ham.7 dependency is a runtime one, and I found no `pipeline-state.json` field that this story consumes.

## Contract Review

✅ **Passed.** The proposal matches AC1–AC4, given the additions above. These points should be fixed in the story or test plan while you are clearing the blocks:

1. **AC2 and AC4 can collide.** A catch-all written for AC2 would swallow the default sender's error, and UNIT-4 would fail. State in the story that the not-wired error propagates and delivery errors do not.
2. **The test plan misses parts of the ACs.** Nothing tests a non-2xx response (AC2), the 5-second limit (AC1) or the real Slack sender.
3. **Nothing scopes the call into `notifyFailover`.** No AC says the payment pipeline or ham.7's failover events invoke it. If no other story covers this, the service could pass every test and never notify anyone, leaving M2 unmoved.

---

## Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | Named persona |
| H2 At least 3 GWT ACs | PASS | 4 ACs |
| H3 Every AC has a test | PASS | UNIT-1 to UNIT-4 |
| **H4 Out-of-scope populated** | **FAIL** | Section is absent |
| H5 Benefit names a metric | PASS | M2 |
| **H6 Complexity rated** | **FAIL** | No rating |
| H7 No HIGH findings | PASS | 0 HIGH |
| H8 No uncovered ACs | PASS | Partial gaps noted above |
| H8-ext Schema dependencies | PASS | Empty declaration, so no fields to check |
| H9 Architecture constraints | PASS | Populated, no HIGH findings |
| H-E2E | PASS | No CSS-layout-dependent ACs |
| H-NFR | PASS | "None — reviewed 2026-05-01" |
| H-NFR2 | PASS | No compliance NFRs |
| H-NFR3 | PASS | No NFR profile required for this story |
| H-NFR-profile | SKIPPED | NFRs are "None" |
| H-GOV | PASS | Two named approvers. M1 signal: neither role (Head of Platform Engineering, CTO) is clearly non-engineering |
| **H-ADAPTER** | **FAIL** | No AC scopes the production wiring |
| H-INF, H-MIG, H-DESIGN | SKIPPED | Assumes their track flags are not set; `pipeline-state.json` was not provided |

**Totals:** 13 passed, 3 failed, 4 skipped.

## ❌ BLOCKED: fixes needed

**H4: add an out-of-scope section.** Suggested text, for you to confirm:
> **Out of scope:** retry, persistence or replay of failed notifications; automated recovery; channels other than `#hamilton-ops`; changes to the payment state machine.

**H6: add a complexity rating.** I suggest medium (2 on a 1–3 scale), because of the concurrency, error handling and production wiring.

**H-ADAPTER: add a wiring AC.** The Architecture Constraints mention `src/server.js`, but that is not an AC. Suggested:
> **AC5:** Given the application is started through `src/server.js`, when startup completes, then `setNotificationSender` has been called with the real Slack webhook sender, and a `notifyFailover` call produces a POST to the configured `#hamilton-ops` webhook rather than the not-wired error.

AC5 also needs a test in the test plan (for example, INT-1: start the app wiring with stubbed HTTP and assert the POST). Without it, H3 and H8 will fail on the re-run. The implementation plan must list the wiring as its own task, separate from the service module.

## Warnings (preview)

- **W2, scope stability not declared:** I recommend option 1, resolve it now by adding the declaration to the story.
- **W4, domain expert review of the verification script:** I have assumed this is done, since the script was not included.
- **W1, W3, W5:** no issues. LOW-1 (possible timing flakiness in UNIT-3) is already acknowledged.

Also worth checking: "NFRs: None" sits alongside 5-second and 100 ms limits, and payment references are sent to Slack. Confirm that their data classification allows this.

## Coding Agent Instructions

**Not issued.** This story must not be assigned or dispatched until all hard blocks pass. Oversight level will be set from the parent epic, which was not included, on the passing run.

---

## Records to save

I can't write files here, so **pipeline state has not been updated**, and no timing record was appended.

Apply this to the ham.13 entry in `.github/pipeline-state.json`, setting `updatedAt` to the time you apply it:
```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H4: story has no out-of-scope section (also H6, H-ADAPTER)",
  "updatedAt": "<ISO 8601 time>"
}
```

Add to `workspace/capture-log.md`:
> (source: agent-auto) ham.13 DoR blocked on H4, H6, H-ADAPTER. Open points: AC2/AC4 error propagation, and no AC scoping the caller of `notifyFailover`.

Save this report as `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.13-dor.md`. The contract stays a draft until the blocks are cleared.

**Next step:** fix the three blocks, add the AC5 test, and re-run `/definition-of-ready`.