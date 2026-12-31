# Test plan: FRAUD-1.1, publish payment events to fraud detection

I have no file or command tools, so nothing has been saved or run. Both outputs are below, with the pipeline updates still to apply.

**Entry check:** passed (story supplied, 3 Given/When/Then ACs, review run 1 PASS with no findings).

**Choices made for you**

| Question | Choice |
|---|---|
| Story | FRAUD-1.1 |
| Stack | 1: repo setup (`npm test` → `node scripts/run-all-tests.js`, plain Node with `assert`), as you described it. I haven't read `package.json`. |
| Test data | 6: mixed (synthetic data, mock publisher, local broker) |
| Who provides data | 1: tests create and clean up their own |
| AC2 | 1: manual scenario only |
| Browser-layout ACs | None |

## ⚠️ Raise these before coding

The review passed with no findings, but I see gaps in the story:

1. **The message doesn't say whether the payment succeeded or failed.** AC1 covers both, but none of its five fields records the outcome. Fraud models will probably need it, and may need currency too. I recommend amending AC1.
2. **AC1 and AC3 conflict during an outage.** A queued event can't be published within 500ms. AC1 should say the limit applies when the channel is available.
3. **Retries can deliver an event twice.** Confirm the fraud system ignores repeats of the same transaction ID.
4. **A crash can lose an event.** If the service stops after the payment is recorded but before the event is published or queued, AC3 doesn't cover it.
5. **"NFRs: none" looks thin** for a payments feed carrying customer IDs. Consider requirements for encryption, access control and retry-queue retention.

---

## Output 1: Technical test plan

`artefacts/2026-03-15-fraud-detection-integration/test-plans/publish-payment-events-to-fraud-detection-test-plan.md`

### Test data strategy

- **Source:** synthetic payment events created in each test, e.g. `txn-test-001`, amount `12345` (minor units, assumed), `merchant-test-01`, `customer-test-01`.
- **Sensitivity:** no production data, PANs or CVVs. Customer IDs are synthetic.
- **Doubles:** mock `MessagePublisher`, in-memory retry store and controllable clock for unit tests.
- **Integration:** local broker (Kafka or RabbitMQ, matching production) in Testcontainers, plus a test database with the retry table. Needs Docker locally and in CI.
- **Cleanup:** each test uses unique transaction IDs and clears the retry table.

### AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1 | U1–U3 | I1 | Scenarios 1–2 | Covered |
| AC2 | None | None | Scenario 3 | **Gap: manual only** |
| AC3 | U4–U8 | I2–I3 | Scenarios 4–5 | Covered |

### Assumed interfaces

The coding agent may rename these but must keep them injectable: a payment service taking `publisher`, `retryStore` and `clock`; `publisher.publish(topic, message)` returning a promise; and a retry worker driven by the clock, with any jitter switched off in tests.

### Unit tests (`tests/fraud-1.1-unit.js`)

| ID | Test | Precondition and action | Expected result |
|---|---|---|---|
| U1 | Publishes a successful payment | Publisher resolves; process a successful payment | Exactly one call, to `payments.fraud-detection`; transaction ID, amount, merchant ID, customer ID and timestamp all equal the input |
| U2 | Publishes a failed payment (edge) | Process a declined payment | Same as U1; the payment remains declined |
| U3 | Uses the event time, not publish time | Event time fixed; clock advanced 200ms before processing | Message timestamp equals the event time; publish is called less than 500ms after the event |
| U4 | Queues the event when publish fails | Publisher rejects; process a payment | Retry store holds one entry with all five fields unchanged |
| U5 | Publish failure leaves the payment unaffected | Publisher rejects; process one successful and one declined payment | Neither call throws; each keeps its original outcome; **both events are queued** |
| U6 | Hanging publisher doesn't block payment (edge) | Publish never settles; process a payment, then advance clock 60s | Payment completes within 500ms without waiting for publish; event is then queued |
| U7 | Backs off exponentially | Publisher always rejects; record the first 4 retry delays | Each delay is longer than the last, by a constant factor greater than 1 |
| U8 | Retries until the channel recovers | Publisher rejects 10 times, then resolves; advance to each scheduled retry | Event delivered with unchanged payload; queue empty; no further publishes; never dropped before success |

### Integration tests (`tests/fraud-1.1-integration.js`)

| ID | AC | Test | Expected result |
|---|---|---|---|
| I1 | AC1 | Process successful and failed payments against a running broker, with a test consumer subscribed beforehand | Each message arrives with correct fields, within 500ms of the event |
| I2 | AC3 | Stop the broker, process a payment, then restart it | Payment succeeds; a row appears in the retry table; after restart the message arrives and the row is removed |
| I3 | AC3 | Queue an event, restart the payment service, then restore the broker | The queued event survives the restart and is delivered |

### NFR tests

None, because the story states no NFRs. The 500ms limit is part of AC1 and is tested there.

### TDD check

All 11 tests should fail now. U5 includes the queue assertion because "payment unaffected" alone could pass before anything is built. Confirm each fails on an assertion or missing feature, not a broken test setup.

**Run:** `node tests/fraud-1.1-unit.js`, `node tests/fraud-1.1-integration.js`, then `npm test`. Check that `run-all-tests.js` picks up the new files.

### Gaps

| AC | Gap type | Reason | Handling | Risk |
|---|---|---|---|---|
| AC2 | External dependency | The fraud system is a third party whose records the payment service can't see | Manual end-to-end scenario 3 | A field or format mismatch could go unnoticed until the manual run, or appear after a later change |

⚠️ **Environment gap:** AC2 needs a connected end-to-end environment and someone who can view the fraud system's records. Neither is confirmed. Assign an owner before `/definition-of-ready`. Agree the message format with the vendor early; checking it on our side would help but would not prove AC2.

**Open points:** retry starting delay and maximum delay, publish timeout, and broker choice aren't specified. U7 assumes no maximum delay applies within the first four retries.

---

## Output 2: AC verification script

`artefacts/2026-03-15-fraud-detection-integration/verification-scripts/publish-payment-events-to-fraud-detection-verification.md`

**Setup**
- Use a test environment only, with test merchants and customers. Never use real card details.
- You need a way to make a test payment, and a developer who can show the messages sent to fraud detection and the list of messages waiting to be re-sent.
- For scenario 3 you also need someone with access to the fraud detection system's records.
- Screen names aren't given in the story, so add the exact ones before use.
- For each payment, note the transaction ID, amount, merchant, customer and time.

**Scenario 1: a successful payment is reported (AC1)**
1. Make a test payment for 123.45 that will be approved.
2. Ask the developer to show the message for that transaction ID.

✅ One message has the same transaction ID, amount, merchant, customer and time. It was sent within half a second of the payment (the developer reads this from the timings).
❌ No message, a wrong or missing detail, or a longer delay.

**Scenario 2: a failed payment is also reported (AC1)**
1. Make a test payment that will be declined.
2. Look up its message.

✅ The payment shows as declined, and a message with the matching details was sent.
❌ Only approved payments produce messages.

**Scenario 3: fraud detection records the payment (AC2, manual only)**
1. Make a new approved test payment and a new declined one.
2. In the fraud detection system, search for each transaction ID.

✅ Each has a fraud evaluation record with the correct transaction ID, amount, merchant, customer and time. Check that the time zone hasn't shifted it and the amount isn't out by a factor of 100.
❌ A record is missing, duplicated or has different details.

**Scenario 4: payments still work during an outage (AC3)**
1. Ask the developer to make the fraud message channel unavailable.
2. Make a test payment.

✅ The payment completes as normal, with no error or noticeable delay. The event appears in the waiting list.
❌ The payment fails or hangs, or the event isn't in the list.

**Scenario 5: waiting messages are sent after recovery (AC3)**
*Continues from scenario 4.*
1. Leave the channel unavailable for a few minutes. Ask the developer to confirm the gaps between retries are growing.
2. Restore the channel and wait for the next retry.

✅ The message arrives with the original details and time, and leaves the waiting list.
❌ It is lost, stays waiting after the next retry, or carries the recovery time.

**Reset:** restore the channel and confirm the waiting list is empty.

---

## Still to apply

**Decisions log (proposed, not accepted on your behalf):** RISK-ACCEPT: AC2 has no automated coverage and relies on manual end-to-end scenario 3. Owner: to be assigned.

**`workspace/capture-log.md`:** (source: agent-auto) FRAUD-1.1 AC2 handled as manual only because the fraud system is external. Payment outcome is missing from the AC1 message fields.

**`.github/pipeline-state.json`, for FRAUD-1.1:**
```json
{
  "stage": "test-plan",
  "updatedAt": "2026-12-31",
  "testPlan": {
    "status": "written",
    "totalTests": 11,
    "passing": 0,
    "artefact": "artefacts/2026-03-15-fraud-detection-integration/test-plans/publish-payment-events-to-fraud-detection-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```
Set this after saving the plan. **Pipeline state has not been updated**, and no timing record was added to `.github/pipeline-timings.jsonl`.

**Next step:** have a fraud operations expert check the verification script and decide on the missing payment outcome. If AC1 changes, update U1, U2, I1 and scenarios 1–3, then run `/definition-of-ready`.