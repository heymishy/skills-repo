# Test plan: Publish payment events to the fraud detection system (FRAUD-1.1)

I have no file tools in this run, so **nothing has been saved, no tests have been run, and pipeline state has not been updated**. Both outputs are below in full, with the state changes to apply at the end.

**Entry check: passed.** The story is present with 3 Given/When/Then ACs, and review run 1 is PASS with no HIGH findings.

| Prompt | Choice made |
|---|---|
| Story | Yes, FRAUD-1.1 |
| Test context | 1: repo setup. `npm test` runs `node scripts/run-all-tests.js`; plain Node scripts using `assert` |
| Test data | 6: mixed. Synthetic and self-contained for AC1 and AC3; connected environment for AC2 |
| Browser-layout detection | No AC triggered; Playwright not needed |
| AC2 untestable | 1: manual scenario only, with the gap logged in /decisions |

**Resolve before /definition-of-ready:**
1. **AC2 has no automated coverage.** It needs a connected environment, access to fraud system records, and a named owner.
2. **AC3 gives no backoff values.** The first delay, growth factor and any maximum delay are unspecified. Tests use an injected policy, but production values need a decision.

---

## Output 1: Technical test plan

**Save to:** `artefacts/2026-03-15-fraud-detection-integration/test-plans/fraud-1.1-publish-payment-events-test-plan.md`

**Story:** FRAUD-1.1 | **Review:** PASS (run 1) | **Benefit metric:** BM-FRAUD-001
**Run all tests:** `npm test`

### Test data strategy

| AC | Source | Owner | Ready? |
|---|---|---|---|
| AC1 | Synthetic events; spy `MessagePublisher`; local broker container | Self-contained | Data yes; container tooling to confirm |
| AC2 | Synthetic payment in a connected environment | **Unassigned** | ⚠️ Not confirmed |
| AC3 | Synthetic events; failing publisher; fake clock; test database; stoppable broker | Self-contained | Data yes; container tooling to confirm |

**PCI/sensitivity:** Use synthetic identifiers only. No PANs, CVVs or real customer IDs in tests, logs or the connected environment.

**Base event:**

```js
const event = {
  transactionId: 'txn-test-0001',
  amount: 42.50,
  merchantId: 'mer-test-001',
  customerId: 'cus-test-001',
  timestamp: '2026-01-15T10:00:00.000Z'
};
```

Match `amount` to the service's existing representation if it uses minor units. Integration tests generate a unique transaction ID and current timestamp per run.

> ⚠️ **TEST DATA GAP:** AC2 needs an environment where the payment service and fraud detection system are connected, plus permission to view fraud evaluation records. **Action:** assign an owner and confirm access before /definition-of-ready, or record as RISK-ACCEPT.

### AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1: publish within 500ms | U1–U3 | I1, I2 | Scenarios 1, 2 | Covered |
| AC2: fraud system records evaluation | None | None | Scenario 3 | ⚠️ Manual only |
| AC3: queue, isolate payment, retry | U4–U10 | I3–I5 | Scenarios 4, 5 | Covered |

### Unit tests

Mock boundary: the injected `MessagePublisher`. U4–U10 also use an in-memory retry store, and U8–U10 a controllable clock.

| ID | Test name | AC | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | Publishes all required fields when a payment succeeds | AC1 | Spy publisher resolves; payment set to succeed | Process payment | One publish call to `payments.fraud-detection`; all five fields equal the source values | No |
| U2 | Publishes all required fields when a payment fails | AC1 | Spy publisher resolves; payment set to be declined | Process payment | One publish call to the same topic; all five fields equal the source values | Yes |
| U3 | Uses occurrence time when publishing is delayed | AC1 | Event occurs at `10:00:00.000Z`; clock advanced 200ms before publish | Publish event | Message timestamp is `10:00:00.000Z`, not `10:00:00.200Z` | Yes |
| U4 | Persists the full event when the topic is unavailable | AC3 | Publisher rejects; retry store empty | Process payment | Store has exactly one pending entry with all five original values | No |
| U5 | Keeps a successful payment successful when publishing fails | AC3 | Publisher rejects; payment set to succeed | Process payment | Publish attempted once; payment result is successful; no publishing error reaches the caller | No |
| U6 | Keeps the original decline when publishing fails | AC3 | Publisher rejects; payment set to be declined | Process payment | Publish attempted once; original decline result and reason returned | Yes |
| U7 | Completes the payment when publishing never responds | AC3 | Publisher returns a promise that never settles | Process payment | Publish attempted once; payment result returns while the promise is still pending | Yes |
| U8 | Increases retry delay exponentially after repeated failures | AC3 | Injected policy: 100ms first delay, factor 2, no jitter; publisher rejects | Advance clock through four retries | Retries occur after successive delays of 100, 200, 400 and 800ms, and none occurs early | No |
| U9 | Keeps retrying while the topic remains unavailable | AC3 | Publisher rejects 10 retries, then resolves | Advance clock through 11 retries | Event stays pending after the 10th failure; the 11th retry publishes it | Yes |
| U10 | Stops retrying after successful delivery | AC3 | One pending event; publisher now resolves | Run due retry, then advance clock well past the next interval | Original five values published once; event no longer pending; no further publish call | No |

The U8 values are **test inputs, not production requirements**.

### Integration tests

| ID | Test name | Seam | AC | Precondition | Action | Expected result |
|---|---|---|---|---|---|---|
| I1 | Delivers a successful payment event within 500ms | Payment service → real adapter → broker | AC1 | Broker running; test consumer subscribed and warmed up | Process successful payment | Consumer receives all five correct fields; broker publish time minus event time is ≤ 500ms |
| I2 | Delivers a failed payment event within 500ms | Payment service → real adapter → broker | AC1 | As I1 | Process declined payment | As I1, for the declined transaction |
| I3 | Saves the event to the database when the broker is down | Adapter → retry table | AC3 | Broker stopped; retry table empty | Process successful payment | Payment is successful; one pending row holds all five correct values |
| I4 | Retains and retries a pending event after a service restart | Retry table → new service instance | AC3 | Pending row exists; broker stopped | Stop service, start broker, start new instance on the same database | Event with original values reaches the topic; row no longer pending |
| I5 | Delivers the queued event when the broker recovers | Retry worker → broker | AC3 | Broker stopped; payment processed; service still running | Restart broker; wait with a bounded timeout | Event with original values reaches the topic; row no longer pending |

**Implementation notes**
- Use the broker that matches production. The story permits Kafka or RabbitMQ but does not say which is in use.
- Confirm that container tooling is installed and that CI can run containers.
- For I1 and I2, use a broker timestamp from the same host clock. If unavailable, use consumer receipt time, which is a stricter measure.
- The test consumer proves delivery to the topic only. It is **not** evidence for AC2.

### NFR tests

**None.** The story states "None for this story". The 500ms limit belongs to AC1 and is tested by I1 and I2.

### Expected failure before implementation

All 15 tests should fail for missing publishing or retry behaviour, not setup errors.

⚠️ U5, U6 and U7 could pass today if they checked only the payment result, because existing payments may already work. Each must also assert that publishing was attempted.

### Gap table

| Gap | AC | Type | Why | Handling |
|---|---|---|---|---|
| Fraud evaluation record cannot be checked automatically | AC2 | External-dependency | Separately deployed third-party system; its state, database and event log are inaccessible | Manual Scenario 3; log in /decisions. A mocked consumer would test only the mock |
| Production latency not proven | AC1 | Environment | A local broker does not reproduce production network or load | I1 and I2 locally; Scenarios 1 and 2 in the connected environment |
| Production backoff settings undefined | AC3 | Specification | Story gives no values or maximum delay | U8 proves the behaviour; product and engineering to set values |

No CSS-layout-dependent gaps.

### Questions for the story owner

These are outside the current ACs, so no tests were added:
- Should the message include **currency** and **payment outcome**? Without them, the fraud system may be unable to interpret the amount or distinguish successful from failed payments.
- What should happen if the topic **and** the retry database are both unavailable? AC3 does not cover this.
- Can the fraud system handle duplicates? A retry after a lost acknowledgement could deliver the same event twice.
- Is "no NFRs" right for security? Customer IDs and payment details are being sent to a third party.

---

## Output 2: AC verification script

**Save to:** `artefacts/2026-03-15-fraud-detection-integration/verification-scripts/fraud-1.1-publish-payment-events-verification.md`

# Checking that payments reach the fraud detection system

**Use this script:** before coding, to agree the behaviour; after release to the test environment, to check it works; and in delivery reviews.

### Setup

Use a **test environment only**, never live payments or real customer details. The story does not name the screens involved, so the delivery team must fill these in first:

| You need | Screen or contact |
|---|---|
| A way to make test payments | `[to be supplied]` |
| A view of messages sent to fraud detection | `[to be supplied]` |
| A view of messages waiting to be resent | `[to be supplied]` |
| Access to fraud evaluation records | `[to be supplied]` |
| Someone who can pause and restore the message connection | `[to be supplied]` |

Ask for one test payment method that succeeds and one that is declined. Use merchant `mer-test-001` and customer `cus-test-001`. Make sure the message connection is on and nothing is waiting to be resent.

### Scenario 1: A successful payment is sent (AC1)

1. Make a payment of **42.50** using the successful payment method.
2. Write down the transaction ID and payment time.
3. Open the sent messages view and find that transaction ID.

**Expected:** There is a message showing the same transaction ID, 42.50, `mer-test-001`, `cus-test-001` and the payment time. It was sent no more than half a second after the payment.

**Something is wrong if:** the message is missing, any detail differs, or it was sent later than that.

☐ Pass ☐ Fail

**Reset:** None. Keep the transaction details for Scenario 3.

### Scenario 2: A failed payment is also sent (AC1)

1. Make a payment of **17.25** using the declined payment method.
2. Confirm that the payment is declined, then write down its transaction ID and time.
3. Find that transaction ID in the sent messages view.

**Expected:** There is a message showing the same transaction ID, 17.25, `mer-test-001`, `cus-test-001` and the payment time. It was sent no more than half a second after the payment attempt.

**Something is wrong if:** only successful payments appear.

☐ Pass ☐ Fail

**Reset:** None.

### Scenario 3: The fraud system records the payment (AC2)

**Manual check only. Do not skip: no automated test covers this.**

1. Open the fraud evaluation records.
2. Search for the transaction ID from Scenario 1.
3. Compare the record with your notes.

**Expected:** There is a fraud evaluation record with the same transaction ID, 42.50, `mer-test-001`, `cus-test-001` and the original payment time.

**Something is wrong if:** the message was sent in Scenario 1 but there is no evaluation record, or any detail differs. Seeing the sent message alone is **not** a pass.

☐ Pass ☐ Fail | Checked by: ________ | Evidence: ________

**Reset:** None.

### Scenario 4: Payments still work when the connection is down (AC3)

1. Ask the support contact to pause the message connection.
2. Make a payment of **63.10** using the successful payment method.
3. Write down the transaction ID and time.
4. Open the view of messages waiting to be resent.

**Expected:** The payment succeeds as normal. The waiting message shows the same transaction ID, 63.10, `mer-test-001`, `cus-test-001` and the payment time.

**Something is wrong if:** the payment fails or hangs, or no message is waiting.

☐ Pass ☐ Fail

**Reset:** Leave the connection paused for Scenario 5.

### Scenario 5: Waiting messages are sent after recovery (AC3)

1. With the connection still paused, look at the resend attempts for the Scenario 4 payment.
2. Check that the gap between attempts gets longer each time.
3. Ask the support contact to restore the connection.
4. After the next scheduled attempt, check the sent and waiting messages views.

**Expected:** The message is sent without anyone resending it. It has the original details and payment time, and is no longer waiting.

**Something is wrong if:** attempts stop during the outage, the message disappears without being sent, or someone must resend it.

☐ Pass ☐ Fail

**Reset:** Confirm that the connection is on and nothing is waiting.

*The test environment needs short waits between attempts for this check to finish within two minutes.*

### Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Before coding: behaviour is correct | | | |
| After merge: behaviour works | | | |

---

## Records to apply

**`/decisions`, proposed and awaiting human approval:**

> **RISK-ACCEPT, FRAUD-1.1 AC2:** No automated test verifies that the third-party fraud detection system records an evaluation. Mitigation: manual Scenario 3 in a connected environment after merge, with evidence retained. Residual risk: a later change in the third-party system could go undetected. Owner: [assign].

**`.github/pipeline-state.json`, for this story, once the files are saved:**

```json
{
  "stage": "test-plan",
  "updatedAt": "[time of write]",
  "testPlan": {
    "status": "written",
    "totalTests": 15,
    "passing": 0,
    "artefact": "artefacts/2026-03-15-fraud-detection-integration/test-plans/fraud-1.1-publish-payment-events-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

**`workspace/capture-log.md`:**

> Source: agent-auto. FRAUD-1.1 AC2 is manual-only because the fraud system is external; a mocked consumer was rejected as false coverage. AC3 backoff is tested through an injected policy because production values are unspecified.

**Timing record:** not written. No start time was captured, so I have not made one up.

---

## Completion

**Test plan content is complete for FRAUD-1.1; saving and state updates are pending.**

- **Technical plan:** 10 unit, 5 integration and 0 NFR tests. AC1 and AC3 are automated; AC2 is manual only.
- **Verification script:** 5 scenarios, including 1 manual gap scenario.
- **Test data:** synthetic data is defined for AC1 and AC3; ⚠️ the AC2 environment and access are unconfirmed.

**Next step:** have a fraud operations expert review the verification script before coding. Do not run /definition-of-ready until AC2 has an owner and a recorded decision, and the backoff values are agreed.