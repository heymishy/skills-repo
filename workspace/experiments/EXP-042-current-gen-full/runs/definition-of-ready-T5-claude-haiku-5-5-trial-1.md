# Definition of Ready: ham.13, Real-time payment failure notification service

**Verdict: BLOCKED.** Four hard blocks fail and two Contract Proposal mismatches must be fixed. Nothing was written to disk: this environment has no file or shell tools, so the artefacts and state updates are given below as text for you to save.

**Entry conditions:** The story and test plan were supplied. The review shows PASS with 0 HIGH findings. The verification script was not supplied, so I assumed it exists and passed, as instructed.

**Choices made without a reply:** The oversight level is High, provisionally. The parent epic was not supplied, so I could not confirm its level; High is the conservative choice for a payments and DR story. Where a warning needed a choice, I took option 1 (resolve), which the author must do.

---

## Step 2: Contract Proposal: ham.13

**What will be built**
- `src/payments/notification-service.js`:
  - `notifyFailover(paymentRef, failureReason)` as the public API.
  - `_sender` / `defaultSender` / `setNotificationSender()` injectable adapter. The default sender throws `Error('Adapter not wired: notificationSender. Call setNotificationSender() before use.')`.
  - A Slack payload builder for `#hamilton-ops` containing paymentRef, failureReason and `new Date().toISOString()`.
  - Fire-and-forget dispatch: errors are caught and written to stderr with paymentRef, and nothing propagates to the caller.
- `src/server.js`: production wiring of the real Slack webhook sender at startup. **No AC currently covers this; see H-ADAPTER.**
- A test file for the module (path not specified in the story).

**What will NOT be built**
- The ham.7 state machine's failover event emission (upstream, out of scope).
- Removal of the existing dashboard polling.
- Retry queues or durable buffering beyond the fire-and-forget pattern.
- Monitoring of the 15-minute recovery SLA itself.
- Any notification channel other than `#hamilton-ops`.

**How each AC will be verified**

| AC | Test approach | Type | Coverage note |
|----|---------------|------|---------------|
| AC1: Slack message to `#hamilton-ops` within 5 s, with paymentRef, reason and ISO 8601 timestamp | UNIT-1: mock sender, assert channel, payload and timestamp format | unit | **The 5-second window is not tested.** |
| AC2: webhook failure is caught and logged to stderr with paymentRef; no propagation | UNIT-2: mock sender throws a network error | unit | **Non-2xx responses are not tested.** |
| AC3: 20 concurrent calls, no loss, caller not blocked over 100 ms | UNIT-3: mock sender with 10 ms delay | unit | Review LOW-1 flags timing flakiness. |
| AC4: unconfigured default sender throws | UNIT-4: no `setNotificationSender` call, assert throw | unit | Covered. |

**Assumptions**
- The Slack webhook returns non-2xx as a rejected promise, or the code converts it to one.
- ham.7 calls `notifyFailover` synchronously from its failover handler.
- The timestamp is taken at call time, not at dispatch time.

**Estimated touch points**
- Files: `src/payments/notification-service.js`, `src/server.js`, a notification test file.
- Services: Slack incoming webhook; ham.7 payment pipeline (caller).
- APIs: `notifyFailover` (internal).
- Schema fields: none declared. Author must supply (see H8-ext).

---

## Step 3: Contract review

❌ **Contract mismatch: hard block (1 of 2)**
- AC: "sent … within 5 seconds"
- Proposed approach: UNIT-1 with a mock sender
- Issue: a mock sender cannot show delivery latency. The 5-second requirement is untested.
- Fix: add a timed test (mock with a bounded delay, assert completion under 5 s), or state that latency is verified by an integration check against a staging webhook.

❌ **Contract mismatch: hard block (2 of 2)**
- AC: "network error or non-2xx response"
- Proposed approach: UNIT-2 covers the network error only
- Issue: the non-2xx branch is part of the AC but has no test.
- Fix: add a case where the mock returns a 500 response and assert the same stderr logging and no propagation.

---

## Checklist

| # | Check | Result | Evidence / note |
|---|-------|--------|-----------------|
| H1 | As/Want/So with named persona | ✅ PASS | "Hamilton payments operations engineer" |
| H2 | ≥3 ACs in Given/When/Then | ✅ PASS | 4 ACs, all in GWT |
| H3 | Every AC has a test | ✅ PASS | AC1–AC4 → UNIT-1–4 |
| H4 | Out-of-scope section populated | ❌ FAIL | The story has no Out-of-scope section. Add one listing the exclusions above. |
| H5 | Benefit linkage names a metric | ✅ PASS | M2 named |
| H6 | Complexity rated | ❌ FAIL | No complexity field. Add one. Recommended: M, since the change spans the payment path, a new adapter and server wiring. Author to confirm. |
| H7 | No unresolved HIGH findings | ✅ PASS | 0 HIGH |
| H8 | No uncovered ACs | ✅ PASS | All ACs mapped (test quality is addressed in the contract review) |
| H8-ext | Upstream schema dependency declared | ❌ FAIL | Upstream ham.7 is listed, so `schemaDepends: [...]` is required and is absent. I could not read `pipeline-state.schema.json`, so I cannot verify any fields. Author must declare them and I will verify on re-run. |
| H9 | Architecture constraints populated; no Category E HIGH | ✅ PASS | Populated; 0 HIGH findings |
| H-E2E | CSS-layout-dependent ACs | ✅ PASS (N/A) | None |
| H-NFR | NFR profile or explicit None | ✅ PASS | "NFRs: None — reviewed 2026-05-01" |
| H-NFR2 | Compliance NFRs signed off | ✅ PASS (N/A) | None |
| H-NFR3 | Data classification not blank | ✅ PASS (N/A) | No NFR profile exists, so nothing to check |
| H-NFR-profile | Profile exists if NFRs declared | ⏭️ SKIP | Story declares None |
| H-GOV | Named non-engineering approver | ✅ PASS (M1 signal) | Approved By: Sarah Chen (Head of Platform Engineering), Marcus Webb (CTO). Both are technology-function roles. The CTO is not clearly engineering, so the check passes, but the signal is weak. Recommend adding a business or product approver. |
| H-ADAPTER | Adapter wiring AC present | ❌ FAIL | `setNotificationSender` is introduced, and the throwing default is correct (b). But no AC covers the production wiring in `src/server.js` (a). Add one, e.g. "Given the application starts, when server.js initialises, then `setNotificationSender` is called with the real Slack sender." Check (c) (wiring as a separate plan task) applies when the plan is written. |
| H-INF | Infra-plan gate | ⏭️ SKIP | `hasInfraTrack` not supplied |
| H-MIG | Migration-review gate | ⏭️ SKIP | `hasMigrationTrack` not supplied |
| H-DESIGN | Design-token gate | ⏭️ SKIP | `hasDesignSystemTrack` not supplied |

**Hard blocks: 4 failed (H4, H6, H8-ext, H-ADAPTER), plus 2 contract mismatches.**

### Warnings

| # | Check | Result | Action |
|---|-------|--------|--------|
| W1 | NFRs populated or confirmed None | ✅ | Explicit None present |
| W2 | Scope stability declared | ⚠️ Not declared | Recommended option 1: author adds a scope stability statement. Not resolved in this run. |
| W3 | MEDIUM findings in /decisions | ✅ N/A | 0 MEDIUM |
| W4 | Verification script expert review | ⚠️ Unverified | Script not supplied; assumed passed per instructions. Expert review cannot be confirmed. |
| W5 | UNCERTAIN gap items addressed | ✅ N/A | No gap table |

No warnings were acknowledged, so no RISK-ACCEPT entries were made. Review LOW-1 (UNIT-3 timing flakiness) is open; the recommended fix is a count-only assertion.

---

## Coding Agent Instructions

**Not issued.** The block is produced only when all hard blocks pass. It will be produced on re-run after the fixes below.

---

## Fixes required before re-running

1. Add an Out-of-scope section (H4).
2. Add a complexity rating (H6).
3. Declare `schemaDepends: [...]` in the DoR contract (H8-ext).
4. Add an AC for production wiring of `setNotificationSender` in `src/server.js` (H-ADAPTER).
5. Add a test for AC1's 5-second window and a non-2xx test case for AC2 (contract mismatches).
6. Declare scope stability (W2). Optionally add a business approver (H-GOV signal) and switch UNIT-3 to a count-only assertion (LOW-1).

---

## Completion output

❌ **Definition of ready: BLOCKED: ham.13**
- Hard blocks: 4 failed, 15 passed or skipped
- Contract mismatches: 2
- Warnings: 2 open (W2, W4)
- Oversight: High (provisional; epic not checked)

Reply: done, and I'll re-run the check.

---

## Artefacts and state (not written: no file tools)

**DoR artefact** → `artefacts/hamilton-core-banking-dr-failover/dor/ham-13-dor.md`: contents as above.

**Contract** → `artefacts/hamilton-core-banking-dr-failover/dor/ham-13-dor-contract.md`: the Contract Proposal above, not yet approved.

**Pipeline state** → `.github/pipeline-state.json`, story ham.13 (intended update):
```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H4: no Out-of-scope section; H6: complexity not rated; H8-ext: schemaDepends not declared; H-ADAPTER: no server.js wiring AC",
  "updatedAt": "2026-12-30T00:00:00Z"
}
```
Guardrail entries for H9 and H-NFR were assessed but cannot be written from here.

**Timing record** → `.github/pipeline-timings.jsonl` via `appendTimingRecord`: not written. Start time not captured in this run.

**Capture log** → `workspace/capture-log.md` (agent-auto):
- ham.13: DoR blocked on four hard blocks and two contract mismatches. Schema fields for ham.7 dependency unverified because the schema file was not readable.

**I did not write any of these.** The pipeline state is not updated and the timing record is missing, so the state update must be applied by hand or by a run with file access.