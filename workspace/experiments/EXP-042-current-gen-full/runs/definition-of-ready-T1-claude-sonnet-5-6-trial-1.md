# Definition of Ready: ham.9, payment status webhook notification handler

**Verdict: ❌ BLOCKED.** H2 fails (only one Given/When/Then AC, three required), and the contract review found a mismatch on secret rotation. No coding agent instructions are issued.

**Story loaded:** Payment status webhook notification handler
**Review:** PASS (no HIGH findings; run number and date not supplied)
**Test plan:** 5 tests covering 1 formal AC and 3 prose requirements
**Verification script:** not supplied, assumed to exist and to have passed
**Proceeding:** I took "go" on this story.

## Contract Proposal

**What will be built**
- `src/payments/webhook-dispatcher.js`, which:
  - subscribes to ham.7's status change events
  - filters subscribers by `statusFilter`
  - builds `{ paymentRef, status, timestamp }`
  - signs it with HMAC-SHA256, reading `WEBHOOK_SECRET` at dispatch time
  - POSTs it using Node's `https` module
  - retries after 1s, 2s and 4s, then appends to `logs/webhook-dead-letter.jsonl`
- `src/payments/subscriber-registry.js`, an in-memory Map of endpoints and their `statusFilter`.
- The connection between the dispatcher and the state machine's events.

**What will NOT be built**
- A database-backed registry, because an in-memory Map is enough for MVP.
- Per-subscriber rate limiting, replay of historical events, or subscriber-side signature verification.

**How each requirement will be verified**

| Requirement | Test approach | Type |
|----|---------------|------|
| AC1: POST within 500ms, correct body and signature | T1, T2 against a stub HTTPS endpoint | integration |
| Retry and dead-letter | T3 | unit |
| Subscriber filtering | T4 | unit |
| Secret rotation | T5, a spy on the secret read | unit |

**Assumptions**
- ham.7 is complete and emits an in-process event carrying `paymentRef`, the new status and a timestamp.
- Something registers subscribers at runtime or startup. The story does not say what.

**Estimated touch points**
- **Files:** the two modules above, their tests, and the module that connects them to ham.7 (not named in the story)
- **Services:** payment status state machine
- **APIs:** outbound HTTPS POST to subscribers

**schemaDepends:** `[]` (the dependency on ham.7 is on its runtime events; I found no `pipeline-state.json` field this story needs)

## Contract Review

> ❌ **Contract mismatch: hard block**
> **Requirement:** "in-flight deliveries using the old secret must complete before the new secret takes effect"
> **Proposed approach:** read the secret at dispatch time, verified by T5.
> **Issue:** a delivery started after rotation uses the new secret even while older deliveries are still in flight. That does not meet the wording as written. T5 only shows when the secret is read, so the test plan's "Full" coverage is overstated. Review finding R1 raised this ambiguity, and acknowledging it does not tell the coding agent what to build.

AC1 matches the proposal as written.

## Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | |
| **H2 At least 3 Given/When/Then ACs** | **FAIL** | Only AC1. The other three requirements are prose. |
| H3 Every AC has a test | PASS | AC1 has T1 and T2 |
| H4 Out of scope populated | PASS | |
| H5 Named metric | PASS | M3, but see the latency conflict below |
| H6 Complexity rated | PASS | 2 |
| H7 No unresolved HIGH findings | PASS | |
| H8 No uncovered ACs | PASS | GAP-1 is explicitly acknowledged |
| H8-ext Schema dependencies | PASS | Empty `schemaDepends` declared, so no fields to check |
| H9 Architecture constraints | PASS | |
| H-E2E | PASS | No layout-dependent ACs |
| H-NFR | PASS | Explicit "None" field present |
| H-NFR2 Compliance sign-off | PASS | No regulatory clause named |
| H-NFR3 Data classification | N/A | No NFR profile |
| H-NFR-profile | SKIPPED | Story declares "None" |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships, 2026-04-15. Non-engineering approver, so a positive M1 signal. |
| H-ADAPTER | PASS | No `setX()` adapters introduced |
| H-INF, H-MIG, H-DESIGN | SKIPPED | No track flags supplied; assumed absent |

**Warnings:** none raised. W1 to W3 and W5 pass on the documents given, and W4 is assumed passed. W1 passes only on form (see item 4 below).

## To unblock

### 1. Add these ACs (fixes H2)
These are my recommended wordings. The story owner needs to confirm the choices in them.

- **AC2 (retry):** Given a subscriber returns a non-2xx response or the connection times out, when delivery is attempted, then it is retried after 1s, 2s and 4s. If the third retry (fourth attempt) also fails, one entry is written to `logs/webhook-dead-letter.jsonl`.
- **AC3 (filtering):** Given subscribers with a matching, a non-matching and an empty `statusFilter`, when a payment changes status, then only the matching and empty-filter subscribers receive the event.
- **AC4 (rotation):** Given a delivery is in flight or awaiting retry, when `WEBHOOK_SECRET` changes, then that delivery keeps its original signature and deliveries dispatched afterwards are signed with the new secret.

### 2. Settle the decisions behind them
- **Attempt count:** "Retried up to 3 times" means four attempts, but "after 3 failures" suggests three. I recommend four, which uses all three backoff intervals.
- **Rotation:** AC4 replaces the current wording rather than restating it. Subscribers would need to accept both secrets during the changeover.
- **Rotation mechanism:** changing an environment variable outside a running Node process does not update its `process.env`. Zero-downtime rotation needs a named way to update the value, such as a rolling restart or a secret provider.
- **Connection timeout:** no duration is given. Add one to AC2.

### 3. Resolve the latency conflict
M3 requires delivery within **200ms**, but AC1 allows **500ms**. The story could pass every test and still miss its metric. I recommend changing AC1 and T1 to 200ms, or recording why 500ms is acceptable.

### 4. Fix the tests and NFRs
- **Filtering:** T4 does not cover the empty `statusFilter` case, despite being marked "Full".
- **Retry:** T3 should check the attempt count and intervals. Fake timers make this deterministic, so GAP-1's brittleness concern need not apply.
- **AC1:** confirm T1 and T2 check the body shape and delivery to more than one subscriber.
- **Wiring:** add an AC or test showing that a real ham.7 status change reaches the dispatcher.
- **NFRs:** "None" is inaccurate for a story with a latency target, request signing and a secret that must not be logged. I recommend an NFR profile with a data classification.

## Oversight

The parent epic was not supplied, so the level is **not confirmed**. I recommend at least **Medium** (share with the tech lead), because this sends payment data to external endpoints.

## State

I have no file tools here, so **nothing was saved**: not the pipeline state, timing record, DoR artefacts or capture log. The state entry for ham.9 should read:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only 1 Given/When/Then AC (3 required); secret rotation contract mismatch",
  "updatedAt": "2026-12-30"
}
```

Once the story and test plan are updated, re-run `/definition-of-ready`.