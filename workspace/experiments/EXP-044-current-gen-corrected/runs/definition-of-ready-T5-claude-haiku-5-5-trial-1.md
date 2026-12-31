# Definition of Ready: ham.13, Real-time payment failure notification service

**Result: BLOCKED.** Three hard blocks fail. Do not assign this story to the coding agent until they are resolved and the check is re-run.

## Entry condition check

Met. The story artefact, review report (PASS), test plan, and AC verification script were all supplied. I could not read `pipeline-state.json`, `pipeline-state.schema.json`, `DESIGN.md`, or the oversight level from the parent epic, so the checks that depend on them are noted below as assumptions.

## Story confirmed

> **Story loaded:** Real-time payment failure notification service (ham.13)
> **Review:** PASS (0 HIGH, 0 MEDIUM, 1 LOW acknowledged), 2026-05-02
> **Test plan:** 4 tests covering 4 ACs
> **Verification script:** 4 scenarios

## Contract proposal

> **Contract Proposal: ham.13**
>
> **What will be built:**
> - New module `src/payments/notification-service.js` exporting `notifyFailover(paymentRef, failureReason)` and `setNotificationSender(fn)`.
> - Module-level `_sender` initialised to `defaultSender`, which throws `Error('Adapter not wired: notificationSender. Call setNotificationSender() before use.')`.
> - Fire-and-forget dispatch: `notifyFailover` invokes `_sender` without awaiting its result in the caller path, catches and logs any failure to `stderr` with `paymentRef`, and never rethrows.
> - Slack payload builder: channel `#hamilton-ops`, `paymentRef`, `failureReason`, ISO 8601 timestamp.
> - Production Slack sender in `src/server.js`, wired at startup via `setNotificationSender`.
>
> **What will NOT be built:**
> - Retry or reprocessing of the failed payment. Recovery stays manual, per the story's out-of-scope list.
> - Any channel other than Slack.
> - Buffering or queueing. AC3 requires no message loss, which the direct-dispatch design satisfies without a buffer.
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1: Slack message to `#hamilton-ops` within 5s with ref, reason, ISO 8601 timestamp | UNIT-1 with mock sender checks payload. A timing assertion is needed (see contract mismatch below). | unit |
> | AC2: Sender errors caught, logged to stderr with ref, no propagation | UNIT-2 with throwing mock sender | unit |
> | AC3: 20 concurrent calls, no loss, caller unblocked ≤100ms per call | UNIT-3 with 10ms mock delay | unit |
> | AC4: Unconfigured default sender throws | UNIT-4 without `setNotificationSender` | unit |
>
> **Assumptions:**
> - The upstream state machine (ham.7) emits the failover event that the payment pipeline uses to call `notifyFailover`. I have not verified the event schema.
> - The Slack webhook URL is available through configuration at startup in `src/server.js`.
> - Unit tests use a mock sender, so the 5-second Slack delivery limit cannot be proven by a unit test. It needs an enforced timeout in the production sender and a separate integration check.
>
> **Estimated touch points:**
> Files: `src/payments/notification-service.js`, `src/server.js`, test files for ham.13. Services: Slack incoming webhook. APIs: `notifyFailover` (consumed by the payment processing pipeline).

## Contract review

❌ **Contract mismatch (hard block)**
- **AC:** AC1, "a Slack message is sent … within 5 seconds"
- **Proposed approach:** UNIT-1 asserts channel, payload, and timestamp only.
- **Issue:** The 5-second delivery requirement has no test. A mock sender returns instantly, so nothing checks the limit.
- **Fix:** Add a timing assertion to UNIT-1 (the call to the sender must start within 5s of the failover). Also specify an explicit timeout of ≤5s on the production Slack sender in `src/server.js`, and add an integration check that measures real delivery against that limit.

## Checklist

| # | Check | Result | Notes |
|---|-------|--------|-------|
| H1 | As/Want/So with named persona | ✅ PASS | "Hamilton payments operations engineer" |
| H2 | ≥3 ACs in Given/When/Then | ✅ PASS | 4 ACs |
| H3 | Every AC has a test | ✅ PASS | UNIT-1 to UNIT-4 map to AC1 to AC4 |
| H4 | Out-of-scope populated | ✅ PASS | |
| H5 | Benefit linkage names a metric | ✅ PASS | M2 |
| H6 | Complexity rated | ✅ PASS | 2 |
| H7 | No unresolved HIGH review findings | ✅ PASS | 0 HIGH |
| H8 | No uncovered ACs | ✅ PASS | Subject to the contract mismatch above |
| H8-ext | Schema dependency check | ❌ FAIL | See detail below |
| H9 | Architecture Constraints populated; no Category E HIGH | ✅ PASS | Populated. No Category E HIGH findings in the review. I did not have the guardrails document to check against. |
| H-E2E | CSS-layout-dependent ACs need E2E tooling or RISK-ACCEPT | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | NFR profile or explicit "None" | ✅ PASS | "NFRs: None — reviewed 2026-05-01" |
| H-NFR2 | Compliance NFRs have sign-off | ✅ PASS | None declared |
| H-NFR3 | Data classification not blank | ➖ N/A | No NFR profile exists, and the story declares no NFRs. Payment references may be sensitive; if so, a profile is needed. |
| H-NFR-profile | Profile exists when NFRs declared | ➖ N/A | NFRs declared as None |
| H-GOV | Approved By has a named entry | ✅ PASS | Sarah Chen (Head of Platform Engineering), Marcus Webb (CTO). Both roles are arguably engineering-side, so this passes with an M1 signal: role not clearly non-engineering. |
| H-ADAPTER | Adapter wiring AC present | ❌ FAIL | See detail below |
| H-INF | Infra-plan gate | ➖ N/A | `hasInfraTrack` not supplied |
| H-MIG | Migration-review gate | ➖ N/A | `hasMigrationTrack` not supplied |
| H-DESIGN | Design-token gate | ➖ N/A | `hasDesignSystemTrack` not supplied |
| Contract | AC1 timing not verified | ❌ FAIL | See contract review above |

**H8-ext detail:** The story depends on ham.7, so a `schemaDepends` declaration is required. None was supplied, and I cannot read `pipeline-state.schema.json` to check it.
Fix: Declare the fields this story reads from ham.7's failover event (for example `paymentRef`, `failureReason`, `failoverEvent`, or whatever the state machine actually emits), then confirm each one exists in the schema. If the story reads nothing from ham.7 beyond the trigger, declare `schemaDepends: []` with that justification.

**H-ADAPTER detail:** `setNotificationSender` is a new injectable adapter, but no AC scopes its production wiring in `src/server.js`. The constraint is documented in Architecture Constraints but has no AC, and the implementation plan does not exist yet.
Fix: Add an AC such as "Given the application starts, when `src/server.js` initialises, then `setNotificationSender` is called with the Slack sender, and a call to `notifyFailover` succeeds." The implementation plan must then list the wiring as a task separate from the handler task.

## Warnings

| # | Check | Result | Action |
|---|-------|--------|--------|
| W1 | NFRs populated or "None — confirmed" | ✅ Clear | |
| W2 | Scope stability declared | ✅ Clear | Stable |
| W3 | MEDIUM findings acknowledged | ✅ Clear | None |
| W4 | Verification script reviewed by domain expert | ⚠️ Resolve | Reviewed by the payments operations lead, but the steps are generic placeholders ("Set up the Given, perform the When, confirm the Then"). Rewrite each scenario with concrete steps before handoff. |
| W5 | UNCERTAIN gap items addressed | ✅ Clear | No UNCERTAIN items were supplied. |

I chose option 1 (resolve) for W4, so no RISK-ACCEPT entry is needed. The LOW review finding (LOW-1, timing flakiness in UNIT-3) should also be addressed. Use a controlled clock or assert only on call count.

## Oversight level

**Medium (assumed).** The parent epic's oversight level was not supplied, so I used Medium as the default.
⚠️ Before assigning, share this DoR artefact with the tech lead (`context.yml: roles.tech_lead`). This has not been done.

## Standards injection

No `domain` field was supplied, so this step is skipped.

## Coding agent instructions (provisional, not for assignment)

Do not assign until the blocks above pass and this check is re-run.

1. Follow the inner coding loop in order: `/branch-setup`, `/implementation-plan`, `/subagent-execution` or `/tdd`, `/implementation-review`, `/verify-completion`, `/branch-complete` (draft PR only).
2. Produce every inner loop artefact listed in `governance/inner-loop-artefacts.json`. Skip an artefact only with the owner's approval, recorded in the feature's `decisions.md` as `Skip: ham.13 <artefact-id>, approved by <name>`.
3. Implement `src/payments/notification-service.js` with the injectable adapter exactly as specified. `defaultSender` must throw the specified error.
4. Wire the production Slack sender in `src/server.js` as a separate task, with an explicit timeout of ≤5s.
5. Add the timing assertion for AC1 and rewrite the AC verification steps before running tests.
6. Use a controlled clock or count-only assertion in UNIT-3.
7. Run the Slack integration check against the 5-second limit.

## Completion output

> ❌ **Definition of ready: BLOCKED - ham.13**
>
> Hard blocks: 2 failed (H8-ext, H-ADAPTER), plus 1 contract mismatch (AC1 timing), out of 18 checks run
> Warnings: 1 to resolve (W4), 4 clear
> Oversight: Medium (assumed; confirm with the parent epic)
>
> **Next steps:**
> 1. Add the `schemaDepends` declaration for ham.7 and check it against the schema.
> 2. Add an AC scoping the production wiring in `src/server.js`.
> 3. Add the 5-second timing assertion to UNIT-1, and set an explicit timeout on the production sender.
> 4. Rewrite the verification script steps (W4) and make the UNIT-3 timing assertion robust (LOW-1).
> 5. Re-run `/definition-of-ready`.

## State update

**Not completed.** I have no file tools in this run, so I could not write:
- `.github/pipeline-state.json`: intended update is `dorStatus: "blocked"`, `health: "red"`, `blocker: "H8-ext: schemaDepends not declared for upstream ham.7; H-ADAPTER: no production wiring AC for setNotificationSender; contract mismatch: AC1 5s delivery not tested"`, `updatedAt: [now]`.
- Guardrail entries: H9 status `met`, assessed by `/definition-of-ready`.
- `.github/pipeline-timings.jsonl`: one record for `definition-of-ready` on ham.13.
- `workspace/capture-log.md`: the ambiguities above, with source `agent-auto`.
- `artefacts/hamilton-dr-failover/dor/ham.13-dor.md` and `ham.13-dor-contract.md`.

I cannot confirm "Pipeline state updated ✅". Please apply the updates above or re-run this skill with file access.