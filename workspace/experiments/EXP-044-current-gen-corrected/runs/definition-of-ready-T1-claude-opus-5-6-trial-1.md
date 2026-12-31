# Definition of Ready: ham.9 Payment status webhook notification handler

**Verdict: ❌ BLOCKED.** There are two hard blocks: H2 (one Given/When/Then AC, minimum three) and a contract mismatch on AC1.

> **Story loaded:** Payment status webhook notification handler
> **Review:** PASS (no HIGH findings, 1 MEDIUM, 1 LOW)
> **Test plan:** 5 tests covering 1 formal AC and 3 prose requirements
> **Verification script:** 1 scenario in the extract supplied

I took "go" as the reply to the story confirmation. `.github/context.yml`, `pipeline-state.json` and the parent epic were not included. Checks that depend on them are marked as assumed.

---

## CONTRACT PROPOSAL

**What will be built**
- `src/payments/webhook-dispatcher.js`:
  - subscribes to ham.7's status change events
  - selects subscribers by `statusFilter`
  - builds the payload and signs it with HMAC-SHA256
  - POSTs using Node's built-in `https`
  - retries with backoff, then appends exhausted deliveries to `logs/webhook-dead-letter.jsonl`
- `src/payments/subscriber-registry.js`: an in-memory Map of subscriber endpoints and their `statusFilter` arrays.

**What will NOT be built**
- A persistent registry, because the story limits the MVP to an in-memory Map.
- Per-subscriber rate limiting, historical replay, or subscriber-side signature verification, all listed as out of scope.
- A subscriber registration API or UI, because the story doesn't mention one (see the assumptions).

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: settled payment sends a signed POST within 500ms | T1 (POST timing) and T2 (signature) against a local HTTPS stub | Integration / unit |
| Retry (prose, not an AC) | T3: dead-letter entry after final failure | Unit |
| Filtering (prose, not an AC) | T4: matching and non-matching filters | Unit |
| Secret rotation (prose, not an AC) | T5: spy confirms the secret is read at dispatch | Unit |

**Assumptions**
- ham.7 is complete and emits an event carrying the payment reference, new status and timestamp.
- Something outside this story populates the registry and connects the dispatcher to the emitter at startup.
- Losing the registry on restart is acceptable, including during a DR failover.

**Estimated touch points**
- Files: `src/payments/webhook-dispatcher.js`, `src/payments/subscriber-registry.js`, their test files, `logs/webhook-dead-letter.jsonl` (runtime output)
- Services: payment state machine (ham.7)
- APIs: outbound HTTPS to subscriber endpoints

**Schema dependency:** `schemaDepends: []`. The ham.7 dependency is a runtime event, not a `pipeline-state.json` field.

---

## CONTRACT REVIEW

> ❌ **Contract mismatch: hard block**
> **AC:** AC1, "an HTTPS POST is sent to **each registered subscriber endpoint**"
> **Proposed approach:** send only to subscribers whose `statusFilter` includes the new status or is empty.
> **Issue:** the contract follows the filtering requirement, which contradicts AC1 as written. A subscriber filtered to `["failed"]` must receive a "settled" event under AC1 and must not under the filtering rule.
> **Fix:** change AC1 to "each registered subscriber whose `statusFilter` matches or is empty".

A mismatch would normally stop the run here. I ran the checklist anyway so that all the fixes can be made in one pass.

---

## CHECKLIST

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format with a named persona (integration partner) |
| **H2** | ❌ **FAIL** | **Only AC1 is in Given/When/Then. Retry, filtering and secret rotation are prose bullets** |
| H3 | ✅ PASS | AC1 has T1 and T2 |
| H4 | ✅ PASS | Four specific exclusions |
| H5 | ✅ PASS | References M3, but see the target conflict below |
| H6 | ✅ PASS | Complexity 2 |
| H7 | ✅ PASS | No HIGH findings |
| H8 | ✅ PASS | No uncovered formal AC, and GAP-1 is explicitly accepted. Re-check after the rewrite |
| H8-ext | ✅ PASS | `schemaDepends` is declared with no fields to check |
| H9 | ✅ PASS | Constraints populated, no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "None — reviewed 2026-05-10" meets the check, but see below |
| H-NFR2 | ✅ N/A | No regulatory clause named |
| H-NFR3 | ✅ N/A | No NFR profile, as NFRs are declared None |
| H-NFR-profile | ⏭️ Skipped | NFRs are declared None |
| H-GOV | ✅ PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15 (non-engineering, positive M1 signal) |
| H-ADAPTER | ✅ N/A | No `setX()` adapter is declared. If one is added, it needs a wiring AC |
| H-INF / H-MIG / H-DESIGN | ⏭️ Skipped | Assumes no track flags are set. Confirm in `pipeline-state.json` |

---

## BLOCKED

> ❌ **BLOCKED: 2 hard blocks failed**
>
> **H2, at least 3 ACs in Given / When / Then:** the story has 1.
> Fix: convert the three prose requirements into formal ACs, then map the tests and verification scenarios to them.
>
> **Contract mismatch, AC1 against subscriber filtering:** the two contradict each other.
> Fix: narrow AC1 to matching subscribers.
>
> Resolve these and re-run /definition-of-ready.

### Decisions needed for the rewrite

1. **How many attempts?** "Retried up to 3 times" with 1s/2s/4s delays means four attempts. "After 3 failures" and T3 imply three, so the 4s delay would never be used. I recommend four.
2. **What does secret rotation guarantee?** This is review finding R1, still open. The story doesn't say whether a retry after rotation uses the old or new secret. I recommend that each delivery keeps its original signature across retries.
3. **How does the new secret reach the process?** Changing an environment variable externally does not update `process.env` in a running Node process. A restart would load it, but would also lose in-memory retries. Reading at dispatch time therefore doesn't deliver zero-downtime rotation by itself.
4. **Which latency target applies?** M3 requires 200ms or less, but AC1 allows 500ms, so the story could pass and still miss its metric. Align them or explain the difference.
5. **Which statuses are covered?** The story says "whenever a payment changes status", but AC1 covers only "settled".

### Draft ACs for the story author

These use my recommended answers and need the author's confirmation.

- **AC1:** Given a payment transitions to any status, when the dispatcher processes the event, then an HTTPS POST is sent within [200ms / 500ms] to each registered subscriber whose `statusFilter` matches or is empty, with body `{ paymentRef, status: <new status>, timestamp }` and a valid `X-Hamilton-Signature`.
- **AC2 (retry):** Given a delivery receives a non-2xx response or times out, when the dispatcher handles the failure, then it retries up to 3 times after delays of 1s, 2s and 4s, stopping on the first 2xx.
- **AC3 (dead letter):** Given the initial attempt and all 3 retries have failed, when the final failure is recorded, then exactly one entry for that event and subscriber is appended to `logs/webhook-dead-letter.jsonl`, without the secret.
- **AC4 (filtering):** Given subscribers with matching, non-matching and empty `statusFilter` arrays, when a status event is dispatched, then only the matching and empty-filter subscribers receive it.
- **AC5 (rotation):** Given a delivery signed with the old secret is awaiting retry, when `WEBHOOK_SECRET` changes, then that delivery's retries keep the original signature and new deliveries use the new secret.

### Test plan changes to make alongside

- **T1/T2:** the summary shows no assertion on the request body. Add one.
- **T3:** align it with the chosen attempt count, and assert the delays using fake timers. That avoids the brittleness given as the reason for accepting GAP-1.
- **T4:** add the empty `statusFilter` case.
- **T5:** the spy proves when the secret is read, not that in-flight deliveries survive rotation. "Full" coverage is overstated.
- **Verification script:** add scenarios for the new ACs and have the payments operations lead review them again.

### Warnings to expect on the re-run

The hard blocks stop the run before warnings, so none have been acknowledged and no RISK-ACCEPT has been logged.

| # | Expected position |
|---|-------------------|
| W1 | Formally met, but "NFRs: None" sits oddly with a latency limit and secret-handling rules. I recommend an NFR profile covering performance and security |
| W2 | Clear: scope is declared Stable |
| W3 | Clear: R1 is acknowledged in /decisions, though the rewrite should resolve it |
| W4 | Clear for the current script; new scenarios need review |
| W5 | GAP-1 is UNCERTAIN but accepted. Close it with fake timers or log a RISK-ACCEPT |

Also confirm that ham.7 is complete, and who owns subscriber registration and startup wiring. Without those, the dispatcher could pass every test and deliver nothing in production.

**Oversight level:** not determined, because the parent epic was not included. Read it from the epic on the re-run.

---

## CODING AGENT INSTRUCTIONS

**Not issued.** This block is only produced when all hard blocks pass. Do not assign ham.9 to the coding agent. Standards injection was also not run; the story has no `domain` field, so it would be skipped.

---

## State update

**Pipeline state has not been updated.** I have no file access in this run, so no artefact, timing record or capture-log entry was saved either. Apply this to the ham.9 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only 1 AC in Given/When/Then format (minimum 3); retry, filtering and secret rotation are prose requirements",
  "updatedAt": "[time of write, ISO 8601]"
}
```

Suggested entry for `workspace/capture-log.md` (source: agent-auto):

> ham.9 blocked at DoR: three requirements written as prose instead of ACs. AC1 contradicts subscriber filtering, the attempt count is ambiguous (3 or 4), and M3 (200ms) conflicts with AC1 (500ms).

**Next step:** the story author settles the five decisions and updates the story. Then update the test plan and verification script, re-run /review on the changed ACs, and re-run /definition-of-ready.