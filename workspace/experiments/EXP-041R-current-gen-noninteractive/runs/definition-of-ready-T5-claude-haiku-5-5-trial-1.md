# Definition of Ready: ham.13, Real-time payment failure notification service

**Result: BLOCKED. 4 hard blocks failed and 3 contract mismatches must be resolved before the story can be assigned to the coding agent.**

I have no file access in this run, so I could not write the artefacts, update `.github/pipeline-state.json`, log timings, or write to `workspace/capture-log.md`. The intended state update is listed at the end.

---

## Entry condition check

| Item | Status |
|------|--------|
| Story artefact | ✅ Provided |
| Review report (PASS, no HIGH findings) | ✅ Provided: 0 HIGH, 0 MEDIUM, 1 LOW |
| Test plan | ✅ Provided (extract): UNIT-1 to UNIT-4 |
| Verification script | Not provided. Assumed to exist and pass, per run instructions. |

**Story loaded:** Real-time payment failure notification service (ham.13)
**Review:** PASS, dated 2026-05-02
**Test plan:** 4 tests covering 4 ACs
**Note:** The review (2026-05-02) and NFR review (2026-05-01) are about seven months old against today's date (2026-12-30). If the story or code has changed since then, re-run `/review` before sign-off.

---

## Step 2: Contract proposal

> **Contract Proposal: Real-time payment failure notification service (ham.13)**
>
> **What will be built:**
> - `src/payments/notification-service.js`: exports `notifyFailover(paymentRef, failureReason)`. Internally holds `let _sender = defaultSender` and exports `setNotificationSender(fn)`.
> - `defaultSender` throws `Error('Adapter not wired: notificationSender. Call setNotificationSender() before use.')`.
> - `notifyFailover` builds a payload containing channel `#hamilton-ops`, `paymentRef`, `failureReason`, and an ISO 8601 timestamp captured at call time. It calls `_sender` without awaiting the result in the caller path (fire-and-forget).
> - Errors from `_sender` are caught and written to `stderr` with `paymentRef` in the line.
> - `src/server.js`: calls `setNotificationSender(slackSender)` at startup, where `slackSender` posts to the Slack incoming webhook.
>
> **What will NOT be built:**
> - Retry or persistence of failed Slack deliveries. AC2 specifies fire-and-forget, so a failed delivery is logged and dropped.
> - Acknowledgement or escalation flow for operators.
> - Any change to the ham.7 payment state machine. It is an upstream producer only.
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1: Slack message in #hamilton-ops within 5s with paymentRef, reason, ISO timestamp | UNIT-1 for payload. **Gap:** no assertion for the 5s bound. | unit |
> | AC2: errors caught, logged to stderr with paymentRef, no propagation | UNIT-2 | unit |
> | AC3: 20 concurrent calls, no loss, caller not blocked >100ms | UNIT-3 | unit |
> | AC4: default sender throws when unwired | UNIT-4 (currently "throws or rejects", which is ambiguous) | unit |
> | Server wiring of the real Slack sender | **No test and no AC.** | integration (missing) |
>
> **Assumptions:**
> - The Slack webhook URL comes from configuration or environment, not hardcoded.
> - ham.7 emits failover events carrying `paymentRef` and `failureReason`.
> - The payment pipeline calls `notifyFailover` from an event handler, so a synchronous throw would reach that handler.
>
> **Estimated touch points:**
> - Files: `src/payments/notification-service.js`, `src/server.js`, a new test file for the notification service
> - Services: Slack incoming webhook, payment processing pipeline (caller)
> - APIs: internal `notifyFailover`, `setNotificationSender`; external Slack webhook

---

## Step 3: Contract review

Four mismatches were found. Each is a hard block.

❌ **Contract mismatch 1: AC2 conflicts with AC4**
- **AC2** says no exception propagates from `notifyFailover`.
- **AC4** requires the default sender's "not wired" error to be visible.
- **Issue:** if the AC2 catch wraps the `_sender` call, the AC4 error is swallowed and misconfiguration stays silent. The contract must specify that the adapter-not-wired error is rethrown, or that the not-wired check runs before the fire-and-forget boundary.

❌ **Contract mismatch 2: AC1 timing is not verified**
- **AC1** requires delivery within 5 seconds.
- **Issue:** UNIT-1 asserts the payload only. Nothing verifies the 5-second bound. The contract must add a timing assertion, using fake timers or a controlled clock.

❌ **Contract mismatch 3: AC4 test assertion is ambiguous**
- **UNIT-4** asserts "throws or rejects," which passes either way.
- **Issue:** the contract must fix one behaviour. Since `notifyFailover` is fire-and-forget, a rejected promise would be unobserved. A synchronous throw, or an awaited call that surfaces the rejection, is the verifiable option.

❌ **Contract mismatch 4: server.js wiring has no AC**
- **Architecture Constraints** say the Slack sender is wired in `src/server.js`.
- **Issue:** no AC covers this wiring, and no test checks it. This is also H-ADAPTER (a) below.

**Contract review: FAILED.** Revise the Contract Proposal before proceeding.

---

## Hard block checklist

| # | Check | Result | Detail |
|---|-------|--------|--------|
| H1 | As / Want / So with named persona | ✅ PASS | "Hamilton payments operations engineer" |
| H2 | At least 3 ACs in Given / When / Then | ✅ PASS | 4 ACs, all GWT |
| H3 | Every AC has a test | ✅ PASS | AC1 to AC4 map to UNIT-1 to UNIT-4 |
| H4 | Out-of-scope section populated | ❌ **FAIL** | No Out-of-Scope section in the story. Fix: add one. The contract proposal's "NOT built" list can be used. |
| H5 | Benefit linkage names a metric | ✅ PASS | M2 (MTTR ≤ 15 min) |
| H6 | Complexity rated | ❌ **FAIL** | No complexity rating in the story. Fix: add one (suggest Medium: new module, one external integration, concurrency). |
| H7 | No unresolved HIGH review findings | ✅ PASS | 0 HIGH. LOW-1 (flaky timing test) is noted below. |
| H8 | Test plan has no uncovered ACs | ✅ PASS | Subject to the AC1 timing gap above, which is a test-depth issue rather than an uncovered AC. |
| H8-ext | Schema dependency declaration | ❌ **FAIL** | ham.7 is upstream, so a `schemaDepends: [...]` declaration is required. It is absent. Fix: declare the failover event fields (for example `paymentRef`, `failureReason`) and check them against `pipeline-state.schema.json`. That schema was not provided, so I could not check field presence. |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated, with no HIGH findings |
| H-E2E | CSS-layout-dependent ACs | ✅ N/A | No such ACs |
| H-NFR | NFR declaration | ✅ PASS | "NFRs: None, reviewed 2026-05-01" |
| H-NFR-profile | Profile exists if NFRs declared | ✅ N/A | Story declares no NFRs |
| H-NFR2 | Compliance NFR sign-off | ✅ N/A | No compliance NFRs |
| H-NFR3 | Data classification not blank | ✅ N/A | No NFR profile required |
| H-GOV | Approved By has non-engineering entry | ✅ PASS | Sarah Chen (Head of Platform Engineering) and Marcus Webb (CTO). The CTO entry is non-engineering, so AC4 does not fire. **M1 signal:** Approved By lacks the `Name — Role — Date` format. Fix: reformat when convenient. Note that the CTO is a technology executive, so independent sign-off quality is worth confirming. |
| H-ADAPTER | Wiring AC for each injectable adapter | ❌ **FAIL** | `setNotificationSender` is introduced, but no AC scopes its production wiring in `src/server.js`. (b) The default throws, which passes. (c) The plan must name wiring as a separate task; the plan was not provided. Fix: add a wiring AC, for example "Given the server starts, when `src/server.js` initialises, then `setNotificationSender` is called with the Slack sender before the first `notifyFailover` call." |
| H-INF | Infra-plan gate | ✅ N/A | `hasInfraTrack` not set. Pipeline state not provided. |
| H-MIG | Migration gate | ✅ N/A | `hasMigrationTrack` not set |
| H-DESIGN | Design-token gate | ✅ N/A | `hasDesignSystemTrack` not set. Backend story. |

**Hard blocks: 4 failed (H4, H6, H8-ext, H-ADAPTER), 13 passed, 6 N/A.**

---

## Warnings

Warnings are not surfaced in detail because the hard blocks have failed. Anticipated items:

- **W1 (NFRs):** confirmed "None" by the story. Acknowledge.
- **W2 (scope stability):** not declared. Declare it when the story is revised.
- **W3 (MEDIUM review findings):** none.
- **W4 (verification script reviewed by domain expert):** cannot confirm. Confirm with the author.
- **W5 (UNCERTAIN test-plan items):** none in the extract.
- **LOW-1 (review):** UNIT-3's 100ms timing assertion may be flaky on slow CI. Use fake timers or a count-only assertion for the non-timing behaviour.

---

## Oversight level

**Assumed High.** The parent epic was not provided, so the level is not confirmed. The story touches payments and DR failover, which supports High. Confirm with the epic owner.

---

## Standards injection

No `domain` field on the story. Skipped.

---

## Coding agent instructions

**Withheld.** These are produced only when all hard blocks pass. Resolve the failures and re-run `/definition-of-ready`.

---

## Result

> ❌ **BLOCKED: 4 hard blocks and 4 contract mismatches**
>
> **Fix before re-running:**
> 1. **H4:** add an Out-of-Scope section.
> 2. **H6:** add a complexity rating.
> 3. **H8-ext:** declare `schemaDepends` for the failover event fields, checked against `pipeline-state.schema.json`.
> 4. **H-ADAPTER / mismatch 4:** add an AC for `server.js` wiring, with a test.
> 5. **Mismatch 1:** specify that the adapter-not-wired error bypasses the AC2 catch.
> 6. **Mismatch 2:** add a 5-second timing assertion for AC1.
> 7. **Mismatch 3:** make UNIT-4 assert one specific behaviour, not "throws or rejects."
> 8. **LOW-1:** replace the wall-clock assertion in UNIT-3 with fake timers or a count-only check.
> 9. **Metadata:** reformat the Approved By entries as `Name — Role — Date` and declare scope stability.
>
> Re-run `/definition-of-ready` once these are addressed.

---

## State update (not performed)

I could not write to `.github/pipeline-state.json`. The intended update for ham.13 is:

- `dorStatus: "blocked"`
- `health: "red"`
- `blocker: "H4: no Out-of-Scope section. H6: no complexity rating. H8-ext: no schemaDepends declaration. H-ADAPTER: no server.js wiring AC."`
- `updatedAt: [now]`
- Guardrail entries for H9 and H-NFR, with schema-valid values only.

Pipeline timing and capture-log entries also need writing once file access is available.