# Definition of ready: ham.13 - Real-time payment failure notification service

> ❌ **BLOCKED.** The main blocker is that no AC covers wiring the real Slack sender in `src/server.js`. All ACs could pass while production has no working notifier.

I have no file access in this session, so I checked only the text you pasted.

**Entry condition**
- **Story, review and test plan:** supplied. The review is PASS with 0 HIGH findings, and the test plan has 4 tests across 4 ACs.
- **AC verification script:** ❌ not supplied. It must exist at `artefacts/2026-04-15-hamilton-dr-failover/verification-scripts/ham.13-verification.md` (adjust if your slug differs). This would normally stop the run, but I continued so you get all the fixes at once.

---

## CONTRACT PROPOSAL

**What will be built**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
- `defaultSender`, which throws the specified "Adapter not wired" error.
- A real Slack webhook sender that treats network errors and non-2xx responses as failures.
- A startup call in `src/server.js` that passes the real sender to `setNotificationSender()`.

**What will NOT be built** (proposed, as the story doesn't define it)
- Retry or durable queuing of failed notifications, because AC2 specifies log and continue.
- Changes to the ham.7 state machine, which is an upstream story.
- Automated payment recovery, because the story supports manual recovery only.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: message content, within 5 seconds | UNIT-1 with a mock sender; no timing check | unit |
| AC2: Slack failure logged, not propagated | UNIT-2 with a throwing mock; no non-2xx case | unit |
| AC3: concurrent calls, no loss, ≤100ms | UNIT-3, 20 concurrent calls | unit |
| AC4: unwired sender fails visibly | UNIT-4 | unit |
| Production wiring | **No AC or test** | none |

**Assumptions**
- AC2 covers delivery failures only. "Adapter not wired" errors still reach the caller, as AC4 requires.
- The Slack webhook URL comes from environment configuration and is never logged.
- ham.7 emits an event with a payment reference and failure reason.

**Estimated touch points**
- **Files:** `src/payments/notification-service.js`, `src/server.js`, a Slack sender module (location to be decided), and test files
- **Services:** payment processing pipeline
- **APIs:** Slack incoming webhook

`schemaDepends`: **not declared** (see H8-ext).

---

## CONTRACT REVIEW

> ❌ **Contract mismatch - hard block (AC1)**
> **Issue:** AC1 requires a Slack message within 5 seconds. UNIT-1 only checks that a mock was called, so neither the real sender nor the time limit is tested.

> ❌ **Contract mismatch - hard block (AC2)**
> **Issue:** AC2 covers network errors and non-2xx responses. UNIT-2 tests only a network error. `fetch`, for example, doesn't reject on a non-2xx response, so that failure could go unlogged.

**Clarification needed:** a blanket `try/catch` written for AC2 would swallow the error AC4 needs to surface. State the assumption above in AC2.

---

## CHECKLIST

| # | Result | Finding |
|---|--------|---------|
| H1 | ✅ PASS | Correct format with a named persona |
| H2 | ✅ PASS | 4 Given/When/Then ACs |
| H3 | ✅ PASS | Every AC has at least one test |
| H4 | ❌ **FAIL** | No out-of-scope section |
| H5 | ✅ PASS | References M2 |
| H6 | ❌ **FAIL** | No complexity rating |
| H7 | ✅ PASS | 0 HIGH findings |
| H8 | ❌ **FAIL** | AC1 and AC2 are partly uncovered, with no acknowledged gap |
| H8-ext | ❌ **FAIL** | ham.7 is upstream, but no `schemaDepends` is declared |
| H9 | ✅ PASS | Constraints populated; no HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "None - reviewed 2026-05-01" |
| H-NFR2 | N/A | No compliance NFRs declared |
| H-NFR3 | N/A | No NFR profile required |
| H-NFR-profile | N/A | NFRs are "None" |
| H-GOV | ✅ PASS (provisional) | Two named approvers. Confirm that the file has an actual `## Approved By` section. |
| H-ADAPTER | ❌ **FAIL** | (a) No wiring AC. (b) The stub throws, as required. (c) No implementation plan supplied showing wiring as a separate task. |
| H-INF, H-MIG, H-DESIGN | ⚪ Not evaluated | Need the track flags in `pipeline-state.json` |

**M1 signal:** Sarah Chen's role is in engineering, and CTO isn't clearly non-engineering. H-GOV passes, but approver independence is recorded as unverified.

---

## BLOCKED

> ❌ **5 checklist hard blocks failed, plus 2 contract mismatches.** H8 and the contract mismatches share the same fixes.

1. **H-ADAPTER:** adapter `setNotificationSender` is introduced by this story, but no AC scopes its production wiring in `server.js`. The Architecture Constraints mention it, but that doesn't satisfy the check. Add an AC such as:
   > **AC5:** Given the application starts via `src/server.js`, when startup completes, then `setNotificationSender` has been called with the real Slack webhook sender, and a subsequent `notifyFailover` call uses that sender rather than `defaultSender`.

   Add a matching test, and make wiring its own task in the implementation plan.
2. **H8 and contract mismatches:** add tests of the real Slack sender against a stub HTTP server, covering:
   - the payload and target channel
   - the 5-second limit
   - a non-2xx response being logged with the payment reference and not propagated
3. **H4:** add an out-of-scope section. The exclusions proposed above are a starting point.
4. **H6:** add a complexity rating.
5. **H8-ext:** declare `schemaDepends: [...]` with the ham.7 fields this story uses. Each must exist in `pipeline-state.schema.json`. Also confirm that ham.7 is complete.

**When you revise the test plan:** LOW-1 suggests dropping UNIT-3's timing assertion. That would leave AC3's 100ms limit untested, so use the controlled clock option instead.

**Warnings W1-W5 and oversight:** not run, because hard blocks stop the check. For the re-run, W1 is likely to come up: the story says "NFRs: None", but AC1 and AC3 contain performance limits. Oversight also needs the parent epic.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is only produced when all hard blocks pass. Do not assign this story yet.

---

## State update

⚠️ **Pipeline state has not been updated**, and no timing record or capture-log entry was written. Apply this to the ham.13 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H4: Out-of-scope section is missing from the story",
  "updatedAt": "[now]"
}
```

`blocker` names H4 because the skill records the first failing block in checklist order.

To re-run, reply **done** with the revised story and test plan, the verification script, the parent epic, and the ham.13 entry from `pipeline-state.json`.