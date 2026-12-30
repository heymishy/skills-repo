# Definition of Ready: ham.13 - Real-time payment failure notification service

**Verdict: ❌ BLOCKED.** Three hard blocks failed: H4, H6 and H-ADAPTER. All three are story edits, and draft text is below.

> **Story loaded:** Real-time payment failure notification service
> **Review:** PASS, 2026-05-02 (0 HIGH, 0 MEDIUM, 1 LOW acknowledged)
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** not supplied, assumed to exist and pass
>
> Non-interactive run: I took "go".

---

## CONTRACT PROPOSAL

**What will be built:**
- `src/payments/notification-service.js`, exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
- A `defaultSender` that throws the adapter-not-wired error.
- A real Slack webhook sender that rejects on network errors and non-2xx responses.
- Startup wiring in `src/server.js`: `setNotificationSender(slackSender)`.

**What will NOT be built:**
- Retry or a durable queue for failed Slack sends. AC2 specifies log-and-continue.
- Automated payment recovery. The story only supports starting manual recovery.
- Changes to the payment status state machine, which belongs to ham.7.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: Slack message with reference, reason and timestamp within 5s | UNIT-1 checks channel and payload. **Addition needed:** a test of the 5s limit | unit + integration |
| AC2: send failure logged, not propagated | UNIT-2 covers a network error. **Addition needed:** a non-2xx case against the real sender | unit + integration |
| AC3: over 10 concurrent calls, no loss, ≤100ms block | UNIT-3, 20 concurrent calls | unit |
| AC4: unwired sender fails visibly | UNIT-4 | unit |

**Assumptions:**
- **AC2 and AC4 need different error handling.** AC2 swallows send failures, while UNIT-4 expects the not-wired error to reach the caller. The module must distinguish them, for example with an error code. A blanket `catch` would fail UNIT-4.
- **An unwired sender would throw into the payment pipeline in production**, which makes the startup wiring critical.
- **The call site is unassigned.** No AC says which story makes the pipeline call `notifyFailover` on a failover event. Without that call, M2 does not move.
- The Slack webhook URL is supplied through secret configuration, not source code.

**Schema dependencies:** `schemaDepends: []`. The ham.7 dependency is on runtime events, and nothing in the story reads pipeline-state fields.

**Estimated touch points:**
- Files: `src/payments/notification-service.js`, `src/server.js`, a Slack sender module (path to be decided), and test files
- Services: payment processing pipeline
- APIs: Slack incoming webhook

---

## CONTRACT REVIEW

✅ **Contract review passed.** The proposed implementation aligns with all four ACs, provided the two test additions above go into the test plan.

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / I want / So that, with a named persona |
| H2 | ✅ PASS | 4 ACs in Given / When / Then format |
| H3 | ✅ PASS | UNIT-1 to UNIT-4 map to AC1 to AC4 |
| **H4** | ❌ **FAIL** | No out-of-scope section in the story |
| H5 | ✅ PASS | M2, manual recovery initiation ≤ 15 minutes |
| **H6** | ❌ **FAIL** | No complexity rating in the story |
| H7 | ✅ PASS | 0 HIGH findings |
| H8 | ✅ PASS | Every AC has a test; AC1 and AC2 are only partly covered (see above) |
| H8-ext | ✅ PASS | `schemaDepends: []` declared, so there are no fields to check. Author to confirm |
| H9 | ✅ PASS | Constraints populated; no HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "NFRs: None — reviewed 2026-05-01" |
| H-NFR2 | N/A | No compliance NFR declared |
| H-NFR3 | N/A | No NFR profile required; see W1 on data classification |
| H-NFR-profile | N/A | NFR section is "None" |
| H-GOV | ✅ PASS | Two named approvers. **M1 signal:** Head of Platform Engineering is an engineering role, and CTO is not clearly non-engineering, so independent sign-off is unverified |
| **H-ADAPTER** | ❌ **FAIL** | No AC scopes the production wiring of `setNotificationSender` |
| H-INF | Skipped | No `hasInfraTrack` flag in the supplied material |
| H-MIG | Skipped | No `hasMigrationTrack` flag in the supplied material |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag in the supplied material |

I could not read `pipeline-state.json`, so confirm the three track flags on re-run.

### Warnings to expect on re-run

The hard blocks stop the run here, so no warnings were acknowledged and no RISK-ACCEPT was logged.

| # | Status | Detail |
|---|--------|--------|
| W1 | ⚠️ Resolve | "NFRs: None" conflicts with the 5s and 100ms limits in AC1 and AC3. Payment references also go to Slack, a third party, with no data classification recorded. If NFRs are added, an NFR profile becomes mandatory |
| W2 | ⚠️ Resolve | No scope stability declaration |
| W3 | ✅ Clear | No MEDIUM findings |
| W4 | ⚠️ Confirm | No evidence supplied of domain expert review |
| W5 | ✅ Clear | No UNCERTAIN items in the extract |

**LOW-1:** I recommend a controlled clock for UNIT-3. A count-only assertion would leave AC3's 100ms limit untested.

**Oversight level:** not determined, because the parent epic was not included. Read it from the epic on re-run.

---

## READY/BLOCKED

> ❌ **BLOCKED - 3 hard block(s) failed**
>
> **H4 Out-of-scope section:** missing from the story.
> Fix: add the section. Draft:
> ```
> ## Out of Scope
> - Retry or durable queuing of failed Slack notifications
> - Automated payment recovery
> - Changes to the payment status state machine (ham.7)
> - [Either: calling notifyFailover from the pipeline, delivered by <story-id>
>   Or: remove this line and add an AC for it here]
> ```
>
> **H6 Complexity:** not rated.
> Fix: add a complexity rating using your team's scale. I suggest mid-range, given the concurrency, external call and split error handling.
>
> **H-ADAPTER:** adapter `setNotificationSender` is introduced by this story but no AC scopes its production wiring in `src/server.js`. The throwing default is correctly specified, but Architecture Constraints mention the wiring without making it testable. All four tests could pass while production has no working sender.
> Fix: add an AC and a matching test. Draft:
> ```
> **AC5:** Given the application starts with a Slack webhook URL configured,
> when src/server.js completes startup, then setNotificationSender has been
> called with the real Slack sender before any failover event is processed,
> and notifyFailover does not raise the adapter-not-wired error.
> ```
> ```
> INT-1: server.js wires the real Slack sender at startup (AC5)
>   - Start the app with the webhook URL pointing at a local stub server
>   - Call notifyFailover('PAY-001', 'DR_FAILOVER')
>   - Assert the stub receives the payload within 5 seconds (also covers AC1)
>   - Repeat with the stub returning 500; assert stderr contains PAY-001
>     and nothing propagates (also covers AC2 non-2xx)
> ```
> The implementation plan must also list the wiring as a separate task from the handler.

**Next steps:**
1. Make the three story fixes, and decide who owns the `notifyFailover` call site.
2. Add INT-1 to the test plan and update the verification script for AC5.
3. Resolve W1 and W2 in the same edit.
4. Re-run `/review` on the changed ACs, then `/definition-of-ready`.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is issued only when all hard blocks pass. Do not assign ham.13 to the coding agent.

---

## State update

⚠️ **Pipeline state not updated.** I have no file access in this run, so nothing was saved, including the DoR artefact, timing record and capture log. Apply this to the ham.13 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H4: out-of-scope section missing from story (also failing: H6 complexity not rated, H-ADAPTER no AC for setNotificationSender wiring in src/server.js)",
  "updatedAt": "<ISO 8601 time of write>"
}
```

Mark any guardrails referenced in the story's Architecture Constraints as `met` for H9, with `assessedBy: "/definition-of-ready"`.