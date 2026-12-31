# Definition of Ready: ham.9 Payment status webhook notification handler

**Verdict: ❌ BLOCKED.** H2 fails because the story has one AC and needs at least three. Contract review also found a mismatch between AC1 and the subscriber filtering requirement. No coding agent instructions are issued.

> **Story loaded:** Payment status webhook notification handler
> **Review:** PASS, 0 HIGH, 1 MEDIUM, 1 LOW (run number and date not supplied)
> **Test plan:** 5 tests covering 1 formal AC and 3 prose requirements
> **Verification script:** not supplied, assumed to exist (scenario count unknown)

This is a non-interactive run, so I took "go" at the confirmation step. `context.yml` was not supplied, so I used canonical gate names.

---

## CONTRACT PROPOSAL

**What will be built:**
- `src/payments/webhook-dispatcher.js`: subscribes to ham.7's status change events, builds the `{ paymentRef, status, timestamp }` payload, signs it with HMAC-SHA256, and POSTs it using Node's built-in `https`.
- Retry logic in the dispatcher: 1s, 2s and 4s backoff, then an entry in `logs/webhook-dead-letter.jsonl`.
- `src/payments/subscriber-registry.js`: an in-memory Map of subscriber endpoints with `statusFilter` matching.
- `WEBHOOK_SECRET` is read at dispatch time and never logged or returned in a response body.

**What will NOT be built:**
- A database-backed registry, because the MVP uses an in-memory Map.
- Per-subscriber rate limiting, because MVP volume does not need it.
- Replay for new subscribers and subscriber-side signature verification, both out of scope in the story.
- A configurable dead-letter path (R2, deferred to post-MVP).

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: settled payment sends a signed POST within 500ms | T1 (POST and timing), T2 (HMAC header) | Not stated in test plan summary; integration proposed |
| Prose: retry and dead-letter | T3 (final state only) | Not stated; unit proposed |
| Prose: subscriber filtering | T4 (matching and non-matching filters) | Not stated; unit proposed |
| Prose: secret rotation | T5 (spy on dispatch-time read) | Not stated; unit proposed |

**Assumptions:**
- ham.7 is complete and emits an event carrying the payment reference and new status.
- The 500ms limit applies to the first delivery attempt, not to retries.
- Subscribers are added in code or at startup. The story does not say how registration happens.
- No injectable `setX()` adapters are introduced.

**Estimated touch points:**
- Files: `src/payments/webhook-dispatcher.js`, `src/payments/subscriber-registry.js`, their tests, and the startup module that connects the dispatcher to ham.7's events
- Services: Hamilton payments service
- APIs: outbound HTTPS to subscriber endpoints

**`schemaDepends: []`** The ham.7 dependency is a runtime event, so this contract relies on no `pipeline-state.schema.json` fields.

---

## CONTRACT REVIEW

> ❌ **Contract mismatch: hard block**
> **AC:** AC1 says the POST is sent to "each registered subscriber endpoint".
> **Proposed approach:** Send only to subscribers whose `statusFilter` includes the status or is empty, as the prose requires.
> **Issue:** A registered subscriber filtered to `["failed"]` must receive the "settled" event under AC1 and must not receive it under the filtering requirement. No implementation can satisfy both.
> **Fix:** Reword AC1 to "each registered subscriber whose `statusFilter` includes 'settled' or is empty".

The checklist normally waits for contract review to pass. I ran it anyway so that all the fixes appear in one report.

---

## CHECKLIST

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format; persona is "Hamilton platform integration partner" |
| **H2** | **❌ FAIL** | **Only AC1 is in Given / When / Then format. Retry, filtering and secret rotation are prose bullets** |
| H3 | ✅ PASS | AC1 has T1 and T2 |
| H4 | ✅ PASS | Four out-of-scope items |
| H5 | ✅ PASS | M3 named (see the target conflict below) |
| H6 | ✅ PASS | Complexity 2 |
| H7 | ✅ PASS | No HIGH findings |
| H8 | ✅ PASS | AC1 covered; GAP-1 explicitly accepted. Must be re-checked once the prose becomes ACs |
| H8-ext | ✅ PASS | Upstream ham.7 is listed; the contract declares `schemaDepends: []`, so there are no fields to check. Author to confirm |
| H9 | ✅ PASS | Constraints populated; no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "NFRs: None — reviewed 2026-05-10" meets the check as written (see W1) |
| H-NFR2 | ✅ PASS | No regulatory clause named |
| H-NFR3 | N/A | No NFR profile required |
| H-NFR-profile | Skipped | NFR section is "None" |
| H-GOV | ✅ PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering approver, so a positive M1 signal |
| H-ADAPTER | ✅ PASS | No `setX()` adapter introduced |
| H-INF | Skipped | No `hasInfraTrack` flag in the supplied material |
| H-MIG | Skipped | No `hasMigrationTrack` flag in the supplied material |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag in the supplied material |

Confirm the three track flags against `pipeline-state.json` on the re-run, as that file was not supplied.

---

## BLOCKED

> ❌ **BLOCKED: 1 checklist hard block and 1 contract mismatch**
>
> **H2 At least 3 ACs in Given / When / Then format:** the story has 1.
> **Fix:** Convert the three prose requirements into formal ACs.
>
> **Contract mismatch:** AC1 conflicts with subscriber filtering.
> **Fix:** Reword AC1 as described above.

### Decisions needed while rewriting the ACs

1. **Retry count:** "Retried up to 3 times" with 1s, 2s and 4s waits means four attempts, but "after 3 failures" and T3 mean three. Under the T3 reading, the 4s wait is never used. I recommend four attempts, with dead-lettering after the fourth failure.
2. **Secret rotation (R1):** The story does not say which secret signs a retry if rotation happens mid-delivery. I recommend signing once at first dispatch and reusing that signature for retries. Also, changing an environment variable externally does not update `process.env` in a running process, so the story must say how the new secret arrives without a restart.
3. **Latency target:** AC1 allows 500ms but M3 requires ≤ 200ms, so the story could pass while missing its metric. I recommend aligning AC1 to 200ms or recording why they differ.

### Suggested ACs

These use my recommended options and need the author's agreement.

- **AC1:** Given a payment transitions to "settled", when the dispatcher processes the event, then an HTTPS POST is sent within 200ms to each registered subscriber whose `statusFilter` includes "settled" or is empty, with body `{ paymentRef, status: "settled", timestamp }` and a correctly computed `X-Hamilton-Signature` header.
- **AC2:** Given a delivery attempt returns non-2xx or times out, when the dispatcher handles the failure, then it retries up to 3 times after waits of 1s, 2s and 4s, and stops on the first 2xx response.
- **AC3:** Given the initial attempt and all 3 retries have failed, when the last failure is handled, then one entry for the event is appended to `logs/webhook-dead-letter.jsonl` and no further attempts are made.
- **AC4:** Given a subscriber whose `statusFilter` is non-empty and excludes the new status, when the event is dispatched, then no request is sent to that subscriber.
- **AC5:** Given a delivery was first signed with the old secret, when the secret is rotated before that delivery completes, then its retries keep the original signature and deliveries first dispatched after rotation use the new secret.

### Test plan changes that follow

- **T1:** Confirm it asserts the request body fields. The summary mentions only the POST and timing.
- **T3:** Align it with the chosen retry count, and add cases for timeout and for success on a retry.
- **T4:** Add the empty `statusFilter` case.
- **T5:** It proves only that the secret is read at dispatch, so "Full" coverage is overstated. Add a rotation during an in-flight delivery.
- **GAP-1:** Fake timers can verify the 1s, 2s and 4s waits without real delays, so this gap can probably be closed.

### Warnings to expect on the re-run

The run stops at the hard blocks, so none of these has been acknowledged or logged as a RISK-ACCEPT.

| # | Position |
|---|----------|
| W1 | **Needs attention.** The field says "None", but the story has a latency limit, payload signing and a rule against logging the secret. I recommend an NFR profile covering these and the classification of payment data sent to third parties |
| W2 | Clear: declared Stable |
| W3 | Clear: R1 is acknowledged in /decisions, though AC5 should resolve it |
| W4 | Domain expert review of the verification script is not evidenced. Confirm it, and review again after the ACs change |
| W5 | GAP-1 is accepted with a rationale, but I recommend closing it |

**Design risk to raise with the author:** this feature is about DR failover, but an in-memory registry is lost on restart or failover. Partners would silently stop receiving notifications unless subscribers are reloaded at startup. Add an AC for reloading them, or record the risk in /decisions.

**Oversight level:** not determined, because the parent epic's level was not supplied. Check it on the re-run.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is produced only when all hard blocks pass. Do not assign ham.9 to the coding agent.

---

## Next steps

1. The story author settles the three decisions and updates the ACs.
2. Re-run `/review` on the changed story.
3. Re-run `/test-plan` to update the tests and verification script.
4. Re-run `/definition-of-ready`.

## State update: not written

I have no file access in this run, so the pipeline state, timing record, capture log and DoR artefacts have **not** been saved. Apply this to the ham.9 entry in `.github/pipeline-state.json`, setting `updatedAt` to the time of the write:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only 1 AC in Given/When/Then format, minimum 3. Also a contract mismatch: AC1 'each registered subscriber' conflicts with statusFilter requirement",
  "updatedAt": "<ISO 8601 time of write>"
}
```

For `workspace/capture-log.md` (source: agent-auto): *ham.9 was blocked at DoR because requirements written as prose beneath a single AC hid an AC1/filtering conflict and a retry-count ambiguity.*