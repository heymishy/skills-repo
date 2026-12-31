# Definition of Ready: ham.13 - Real-time payment failure notification service

**Result: ❌ BLOCKED.** One hard block failed (H-ADAPTER): no AC covers wiring the real Slack sender in `src/server.js`.

> **Story loaded:** Real-time payment failure notification service
> **Review:** PASS - 2026-05-02 (run number not shown), 0 HIGH, 0 MEDIUM, 1 LOW
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** 4 scenarios, reviewed by the payments operations lead

Entry conditions are met. I took "go" as the reply. `context.yml` was not included, so I used the standard gate names.

---

## CONTRACT PROPOSAL

**What will be built:**
- **`src/payments/notification-service.js`**, containing:
  - `notifyFailover(paymentRef, failureReason)`, which builds the `#hamilton-ops` payload with an ISO 8601 timestamp and dispatches it without waiting for Slack.
  - `setNotificationSender(fn)` and a `defaultSender` that throws the adapter-not-wired error.
  - Error handling that logs delivery failures to `stderr` with the payment reference. The adapter-not-wired error is not swallowed.
- **A real Slack webhook sender** that treats network errors and non-2xx responses as failures, with a timeout inside AC1's 5-second limit.
- **Startup wiring in `src/server.js`** that calls `setNotificationSender()` with the real sender.

**What will NOT be built:**
- Automatic retry or reprocessing of failed payments, because recovery is manual only.
- Channels other than Slack.
- Changes to the ham.7 state machine.
- The payment pipeline's call to `notifyFailover`, because no AC covers it (see Assumptions).

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: correct Slack message within 5 seconds | UNIT-1 checks the payload; **add** a sender timeout test for the 5-second limit | unit |
| AC2: Slack failure logged, not propagated | UNIT-2 covers a network error; **add** a non-2xx case | unit |
| AC3: no loss above 10 concurrent calls, caller blocked ≤ 100ms | UNIT-3, 20 concurrent calls, using a controlled clock | unit |
| AC4: unwired module fails visibly | UNIT-4, default sender error reaches the caller | unit |
| Production wiring | **No AC and no test** (see H-ADAPTER) | none |

**Assumptions:**
- ham.7 is complete and emits failover events. Its status was not included.
- The webhook URL comes from environment configuration, not source code.
- Another story owns the pipeline's call to `notifyFailover`. If none does, M2 will not move even when this story ships.
- Payment references may be sent to Slack under the organisation's data rules.

**Estimated touch points:**
- Files: `src/payments/notification-service.js`, a Slack sender module (path to be decided), `src/server.js`, test files
- Services: Slack
- APIs: Slack incoming webhook

**schemaDepends:** `[stage]` (used to confirm ham.7 is complete)

---

## CONTRACT REVIEW

> ✅ **Contract review passed** - the proposed implementation aligns with all four stated ACs, provided the test additions above are made.

**AC2 and AC4 can conflict.** A catch-all handler would satisfy AC2 but swallow the AC4 error and fail UNIT-4. The contract resolves this by catching delivery failures only. I recommend stating that distinction in AC2.

---

## CHECKLIST

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / I want / So that, with a named persona |
| H2 | ✅ PASS | 4 ACs in Given / When / Then |
| H3 | ✅ PASS | UNIT-1 to UNIT-4 map to AC1 to AC4 |
| H4 | ✅ PASS | Two exclusions listed |
| H5 | ✅ PASS | M2, recovery initiation ≤ 15 minutes |
| H6 | ✅ PASS | Complexity 2 |
| H7 | ✅ PASS | 0 HIGH findings |
| H8 | ✅ PASS | No AC is wholly uncovered; two clauses lack tests (see Fix 2) |
| H8-ext | ✅ PASS (assumed) | ham.7 is upstream and `schemaDepends` is declared. The schema was not included, so confirm `stage` is present on re-run |
| H9 | ✅ PASS | Constraints populated; no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "NFRs: None — reviewed 2026-05-01" |
| H-NFR2 | ✅ PASS | No compliance NFRs declared |
| H-NFR3 | N/A | No NFR profile required |
| H-NFR-profile | Skipped | NFR section is "None" |
| H-GOV | ✅ PASS | Two named approvers, dated. M1 signal: neither the Head of Platform Engineering nor the CTO is clearly non-engineering, so independent sign-off is unverified |
| **H-ADAPTER** | ❌ **FAIL** | **No AC scopes the production wiring** |
| H-INF | Skipped | No `hasInfraTrack` flag supplied |
| H-MIG | Skipped | No `hasMigrationTrack` flag supplied |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag supplied |

**H-ADAPTER in detail:**

| Requirement | Result |
|---|---|
| (a) Explicit AC for production wiring | ❌ Appears only in Architecture Constraints |
| (b) Default stub throws | ✅ Architecture Constraints and AC4 |
| (c) Wiring is a separate task in the implementation plan | Pending: the plan is written after DoR |

---

## READY/BLOCKED

> ❌ **BLOCKED - 1 hard block failed**
>
> **H-ADAPTER FAIL:** adapter `setNotificationSender` is introduced by this story but no AC scopes its production wiring in `server.js`. Add a wiring AC before sign-off.

All four tests could pass while production still runs the throwing default sender. The first real failover would then send no alert and could throw an error into the payment pipeline.

### Fix 1: required to clear the block

Add this AC to the story:

> **AC5:** Given the application is started with a Slack webhook URL configured, when startup in `src/server.js` completes, then `setNotificationSender` has been called with the real Slack sender, and a subsequent `notifyFailover` call sends a request to the configured webhook URL rather than throwing the adapter-not-wired error.

Then add a matching test and verification scenario, or H3 will fail on re-run:

> **INT-1 (AC5):** Start the application through its real startup path with the webhook URL pointing to a local stub server. Call `notifyFailover('PAY-001', 'DR_FAILOVER')` without calling `setNotificationSender` in the test. Assert that the stub receives the expected payload.

### Fix 2: recommended in the same edit

1. **AC1:** add a test for the 5-second limit.
2. **AC2:** add a non-2xx response test, and state that the adapter-not-wired error is excluded from the catch.
3. **AC3:** resolve LOW-1 with a controlled clock. A count-only assertion would leave the 100ms limit untested.
4. **NFRs:** reconsider "None". The ACs contain latency targets, and payment references go to a third party. If you declare NFRs, H-NFR-profile will require a feature NFR profile.
5. **Call site:** name the story that connects ham.7's failover events to `notifyFailover`.

**Next step:** update the story, test plan and verification script, have `/review` cover AC5, then re-run `/definition-of-ready`.

**Not run because of the block:** warnings W1-W5, oversight level and standards injection. The parent epic is also needed to determine the oversight level.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is produced only when all hard blocks pass. Do not assign ham.13 to a coding agent yet.

---

## State update

⚠️ **Pipeline state has not been updated.** I have no file access in this run, so nothing was saved, including the timing record. Apply these fields to ham.13 in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H-ADAPTER FAIL: setNotificationSender has no AC scoping its production wiring in src/server.js",
  "updatedAt": "<ISO 8601 time of write>"
}
```

Add this entry to `workspace/capture-log.md`:

```
2026-12-31 | source: agent-auto | definition-of-ready | ham.13
Blocked on H-ADAPTER: wiring stated in Architecture Constraints but not in an AC.
Ambiguity: AC2 (swallow errors) vs AC4 (surface adapter-not-wired error).
Open: owner of the notifyFailover call site is not named.
M1 signal: approver independence unverified.
```