# Definition of Ready: ham.9, payment status webhook notification handler

**Verdict: ❌ BLOCKED.** One hard block failed (H2): the story has only one Given/When/Then AC. No coding agent instructions are issued.

**Story loaded:** I took "go" on this story. Review has no HIGH findings, the test plan has 5 tests (T1–T5), and the verification script was reviewed by the payments operations lead.

## 1. Contract proposal (not yet approved)

**What will be built**
- `src/payments/webhook-dispatcher.js`:
  - Subscribes to ham.7's status change events.
  - Filters subscribers by `statusFilter`.
  - Builds `{ paymentRef, status, timestamp }` and signs it with HMAC-SHA256, reading `WEBHOOK_SECRET` at dispatch time.
  - POSTs using Node's `https` module, retries with backoff, and appends exhausted deliveries to `logs/webhook-dead-letter.jsonl`.
- `src/payments/subscriber-registry.js`: an in-memory Map of endpoint and `statusFilter`.

**What will NOT be built:** a persistent registry, per-subscriber rate limiting, replay for new subscribers, or subscriber-side signature verification. All are out of scope for the MVP.

| AC or requirement | Test approach | Type |
|---|---|---|
| AC1: settled payment delivered | Emit the event with `https` stubbed. Assert each subscriber is POSTed to within 500ms, and check the body fields and recomputed signature. | unit |
| Retry (prose) | Fake timers. Assert attempt count, intervals and dead-letter entry. | unit |
| Filtering (prose) | Matching, non-matching and empty filter. | unit |
| Secret rotation (prose) | Change the secret while a delivery is in flight and check which signature each attempt carries. | unit |

**Assumptions:** ham.7 is complete and emits an event carrying payment reference, new status and time. Something in production startup loads the dispatcher.

**Estimated touch points**
- Files: the two modules above, their tests, and possibly a server or wiring file
- Services: ham.7 state machine
- APIs: outbound HTTPS to subscribers

**schemaDepends:** `[]` (the dependency on ham.7 is a runtime event, and no pipeline-state fields are consumed)

## 2. Contract review

✅ The proposal aligns with AC1, the only formal AC. The prose requirements can't be reviewed as settled ACs, and they have the problems listed in section 4.

## 3. Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story and persona | PASS | |
| **H2 At least 3 Given/When/Then ACs** | **FAIL** | Only AC1. Retry, filtering and rotation are prose. |
| H3 Every AC has a test | PASS | AC1 has T1 and T2 |
| H4 Out of scope populated | PASS | |
| H5 Named metric | PASS | M3, but see issue 1 |
| H6 Complexity | PASS | 2 |
| H7 No HIGH findings | PASS | |
| H8 No uncovered ACs | PASS | GAP-1 is acknowledged |
| H8-ext Schema dependencies | PASS | Empty declaration, nothing to check |
| H9 Architecture constraints | PASS | |
| H-E2E | PASS | No layout-dependent ACs |
| H-NFR | PASS | Explicit "None" with review date |
| H-NFR2 | PASS | No regulatory NFR named |
| H-NFR3 | N/A | No NFR profile, since NFRs are declared None |
| H-NFR-profile | SKIP | NFRs are "None" |
| H-GOV | PASS | Priya Sharma, Head of Platform Partnerships (non-engineering; positive M1 signal) |
| H-ADAPTER | N/A | No `setX()` adapter is described |
| H-INF, H-MIG, H-DESIGN | SKIP | Assumed no track flags; pipeline state was not provided |

> ❌ **BLOCKED: 1 hard block failed**
>
> **H2:** the story has 1 Given/When/Then AC and needs at least 3.
> **Fix:** turn the three prose requirements into ACs, then update the test plan and verification script to match.

## 4. Fix these in the same pass

Rewording the prose alone would clear H2 but carry these problems into the code.

1. **Latency target conflicts.** M3 requires ≤200ms from status change to delivery, but AC1 allows 500ms. A build could pass AC1 and still miss the metric. Change AC1 to 200ms, or record why M3 differs.
2. **Retry count conflicts.** "Retried up to 3 times" with 1s, 2s and 4s delays means 4 attempts. "After 3 failures" and T3 mean 3 attempts, so the 4s delay would never happen.
3. **Rotation requirement isn't met by the design.** Reading the secret at dispatch time lets new deliveries use the new secret while old ones are still in flight. T5 doesn't test the stated requirement. It is also unclear whether retries re-sign. R1 is acknowledged, but the AC still needs a definite behaviour.
4. **Test coverage is thinner than the table says.** Filtering is marked "Full", but the listed T4 doesn't cover an empty `statusFilter`. The T1 and T2 descriptions don't mention checking the body fields.

**Suggested ACs** (my recommendations for the story owner to confirm; the 5s timeout is a new value I've proposed):

- **AC2, retry:** Given a subscriber returns non-2xx or doesn't respond within 5s, when every attempt fails, then the dispatcher makes 4 attempts in total, waiting 1s, 2s and 4s between them, and then writes one entry to `logs/webhook-dead-letter.jsonl`.
- **AC3, filtering:** Given subscribers with a matching, a non-matching and an empty `statusFilter`, when a payment changes to "settled", then only the matching and empty-filter subscribers receive it.
- **AC4, rotation:** Given a delivery is in progress, when `WEBHOOK_SECRET` changes, then that delivery's retries keep the original signature and deliveries dispatched afterwards use the new secret.

AC4 replaces "in-flight deliveries must complete before the new secret takes effect". Subscribers may need to accept both secrets during rotation.

For GAP-1, fake timers can assert the backoff intervals without real-time waits, so I recommend closing the gap rather than deferring it.

## 5. Warnings (preview only; nothing accepted or logged)

- **W1:** passes on the wording, but "NFRs: None" sits oddly with a latency target and a secret-handling rule. I recommend recording both as NFRs, which would then require an NFR profile with data classification.
- **W2–W4:** no concerns. Scope is stable, R1 is acknowledged, and a domain expert reviewed the script. New ACs will need that review again.
- **W5:** GAP-1 is marked UNCERTAIN but explicitly accepted. Closing it is still preferable.

Also consider an AC for production wiring. Nothing currently requires the dispatcher to be connected to the running application, so unit tests could pass while no webhooks are sent.

**Oversight level:** not assessed. Read it from the parent epic on the re-run.

## 6. State update (not written)

I can't read or write files here, so **pipeline state has not been updated**, no timing record was appended, and no DoR files were saved. Apply this to ham.9 in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H2: only 1 Given/When/Then AC; at least 3 required",
  "updatedAt": "2026-12-31"
}
```

Merge into the feature-level `guardrails[]`:

```json
{ "id": "ADR-011", "category": "adr", "label": "Artefact-first", "status": "met", "assessedBy": "/definition-of-ready", "assessedAt": "2026-12-31" }
```

Add to `workspace/capture-log.md` (source: agent-auto): "ham.9 DoR blocked on H2. Open decisions: 200ms vs 500ms latency, 3 vs 4 delivery attempts, secret rotation behaviour."

**Next step:** update the story, test plan and verification script, then re-run /definition-of-ready.