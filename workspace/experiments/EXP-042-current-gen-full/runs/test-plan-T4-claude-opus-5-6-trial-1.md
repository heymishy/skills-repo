# Test plan run: FRAUD-1.1

**Nothing has been saved.** I have no file or command access in this run, so both documents are below for you to save, and the pipeline state is not updated.

**Entry check:** 3 ACs in Given/When/Then format. The review report was not included, so I assumed it exists and passed.

| Step | Choice taken |
|---|---|
| Test context | Option 1, the repo's configured stack. **I could not read `package.json`, so the runner is unconfirmed**; tests are framework-neutral. |
| Test data | Option 6, mixed |
| Browser-layout check | No AC triggers it |
| AC2 | Option 1, manual scenario only, plus a proposed `/decisions` entry for the automation gap |

## Resolve before `/definition-of-ready`

1. **AC2 has no automated coverage.** It needs a connected environment and someone with access to fraud system records.
2. **"None for this story" is doubtful for NFRs.** AC1 contains a 500ms latency requirement, and customer IDs go to a third party. Confirm "None" explicitly, or add performance, privacy and security NFRs.
3. **The 500ms limit is ambiguous.** I assumed it applies to every event while the topic is available, from the payment's occurrence to broker acknowledgement. Confirm this, or set a percentile and load.
4. **The retry policy is undefined.** Initial delay, multiplier, maximum delay, jitter and publish timeout are needed.
5. **Queue write failure is undefined.** If the topic and retry table both fail, the event could be lost, contradicting "every payment event".

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-03-15-fraud-detection-integration/test-plans/FRAUD-1.1-test-plan.md`

**Story:** Publish payment events to the fraud detection system (FRAUD-1.1)
**Benefit metric:** BM-FRAUD-001
**Test runner:** ⚠️ Unconfirmed; read from `package.json` `scripts`
**Status:** Written, not run. All tests are intended to fail before implementation.

## Test data strategy

| AC | Source | Owner | Ready? |
|---|---|---|---|
| AC1 | Synthetic events; mock `MessagePublisher`; local broker container | Self-contained | Yes, once container support is confirmed in CI |
| AC2 | Synthetic payments in a connected test environment | Unassigned | ⚠️ Gap |
| AC3 | Synthetic events; failing or hanging publisher; test database; stoppable broker | Self-contained | Yes, with the same container dependency |

**PCI/sensitivity:** The five specified fields include no PAN or CVV. Use synthetic merchant and customer IDs only, with no production data or real card details.

> ⚠️ **TEST DATA GAP:** AC2 needs a connected environment, a test merchant and customer recognised by both systems, and read access to fraud evaluation records. **Action:** assign an owner and resolve or RISK-ACCEPT before `/definition-of-ready`.

**Base fixture** (field names are illustrative; align them with the agreed message schema):

```json
{
  "transactionId": "txn-test-0001",
  "amount": "125.50",
  "merchantId": "mer-test-001",
  "customerId": "cus-test-001",
  "timestamp": "2026-01-15T10:00:00.000Z"
}
```

## AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1: publish within 500ms | U1–U3 | I1–I2 | Scenarios 1–2 | Covered |
| AC2: fraud system records evaluation | None | None | Scenario 3 | ⚠️ Manual only |
| AC3: queue, isolate, retry | U4–U9 | I3–I5 | Scenario 4 | Covered |

A mock publisher or local broker shows that a message was sent. Neither shows that the fraud system recorded it, so AC1 tests must not be cited as AC2 coverage.

## Unit tests

**U1: publishes all required fields when a payment succeeds** (AC1)
- **Precondition:** Publisher spy resolves; base fixture payment will succeed.
- **Action:** Process the payment event.
- **Expected:** Publisher is called once with topic `payments.fraud-detection` and all five fixture values.
- **Edge case:** No

**U2: publishes all required fields when a payment fails** (AC1)
- **Precondition:** Publisher spy resolves; payment `txn-test-0002` will be declined.
- **Action:** Process the payment event.
- **Expected:** Publisher is called once with the same topic and all five values for `txn-test-0002`.
- **Edge case:** Yes

**U3: uses the payment occurrence time when publishing happens later** (AC1)
- **Precondition:** Event occurred at `10:00:00.000Z`; controlled clock reads `10:00:00.200Z`.
- **Action:** Process the event.
- **Expected:** Published timestamp is `2026-01-15T10:00:00.000Z`.
- **Edge case:** Yes

**U4: persists the event when publishing fails** (AC3)
- **Precondition:** Publisher rejects with "topic unavailable"; retry store is empty.
- **Action:** Process the base event.
- **Expected:** Retry store contains one entry with all five original values.
- **Edge case:** No

**U5: preserves the payment result when publishing fails** (AC3)
- **Precondition:** Publisher rejects. Run once with a successful payment and once with a declined one.
- **Action:** Process each payment.
- **Expected:** One publish attempt per payment; results remain successful and declined respectively; no publishing error reaches the caller.
- **Edge case:** Yes
- **TDD note:** The result assertion alone would pass today. The publish-attempt assertion makes this test fail before implementation.

**U6: completes the payment when publishing hangs** (AC3)
- **Precondition:** Publisher returns a promise or future that never settles.
- **Action:** Process a payment that will succeed.
- **Expected:** Publisher is called once and the payment returns successful while publishing is still pending.
- **Edge case:** Yes
- **TDD note:** The publish-call assertion is required for the same reason as U5.

**U7: increases retry delays exponentially when failures repeat** (AC3)
- **Precondition:** Controlled clock; jitter disabled; test configuration of 100ms initial delay, multiplier 2, and a cap above 800ms. These are test values, not proposed production settings.
- **Action:** Fail the initial publish and the first three retries, advancing the clock each time.
- **Expected:** The first four retries are scheduled after 100, 200, 400 and 800ms, with no early attempts.
- **Edge case:** No

**U8: keeps the event queued when many retries fail** (AC3)
- **Precondition:** One queued event; publisher rejects 20 consecutive retries.
- **Action:** Advance the clock through all 20 retries.
- **Expected:** The event remains queued with its original values and a 21st retry is scheduled.
- **Edge case:** Yes

**U9: stops retrying when a queued event publishes successfully** (AC3)
- **Precondition:** One queued event; publisher rejects once, then resolves.
- **Action:** Advance through two retries, then past the next possible retry time.
- **Expected:** The successful call contains the original five values; the event is no longer pending; no third retry occurs.
- **Edge case:** No

## Integration tests

**I1: delivers successful and failed payment events to the topic** (AC1)
- **Seam:** Payment service → `MessagePublisher` → broker
- **Precondition:** Local broker running; test consumer subscribed to `payments.fraud-detection`.
- **Action:** Process one successful and one declined payment.
- **Expected:** Consumer receives one message per transaction ID, each with the correct five values.

**I2: publishes within 500ms when the topic is available** (AC1)
- **Seam:** Payment occurrence → broker acknowledgement
- **Precondition:** Broker and service warmed up; one clock source used for both measurements.
- **Action:** Process 100 synthetic payments sequentially.
- **Expected:** All 100 are acknowledged, each no more than 500ms after its payment occurred.
- **Limitation:** This does not prove latency under production load.

**I3: commits the payment and queues the event when the broker is unavailable** (AC3)
- **Seam:** Publisher failure → retry table
- **Precondition:** Broker stopped; real test database running; retry table empty.
- **Action:** Process a payment that will succeed.
- **Expected:** Payment is stored as successful and the retry table contains one matching event with all five values.

**I4: delivers the queued event when the broker recovers** (AC3)
- **Seam:** Retry table → retry worker → broker
- **Precondition:** One event queued during an outage; short test backoff configured.
- **Action:** Restart the broker and allow the next retry to run.
- **Expected:** Consumer receives the original five values and the event is no longer pending.

**I5: retries the queued event when the payment service restarts** (AC3)
- **Seam:** Persistent store → restarted worker
- **Precondition:** Broker stopped; one event queued.
- **Action:** Restart the payment service, then the broker.
- **Expected:** The event remains stored after the service restart and is then delivered with its original values.

## NFR tests

None written, because the story states "None for this story". The 500ms requirement is tested under AC1 by I2. Confirmation of the NFR position is outstanding.

## Gap table

| Gap | AC | Type | Handling | Owner / action |
|---|---|---|---|---|
| Fraud system processing and recording cannot be observed by the payment service | AC2 | External dependency | Scenario 3; proposed RISK-ACCEPT for no automated regression coverage | Unassigned; secure environment and record access |
| Latency under production load | AC1 | Undefined requirement | I2 covers sequential events only | Product/engineering to define load and percentile |
| Topic and retry store fail together | AC3 | Unspecified behaviour | No test until expected behaviour is agreed | Product/engineering to decide |

**Optional mitigation for AC2:** If the vendor supplies a message schema, validate published messages against it in CI. This would catch format drift but would not verify AC2.

**Proposed `/decisions` entry:**

> **RISK-ACCEPT (proposed, needs approval): FRAUD-1.1 AC2.** The third-party fraud system's records are inaccessible to the payment service, so AC2 has no automated coverage. It will be verified manually in a connected environment before release and after changes to the message format or fraud system integration. Residual risk: a fraud system processing failure may go undetected between checks. Approver: [name].

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-03-15-fraud-detection-integration/verification-scripts/FRAUD-1.1-verification.md`

## Payment events reach the fraud detection system

**Use this for:** agreeing the behaviour before coding, checking it after release to the test environment, and demonstrating it to stakeholders.

### Setup

Ask the delivery team to provide:

- A test environment with the payment and fraud detection systems connected
- A way to make one successful and one declined test payment
- A test merchant and customer, with their IDs written down
- A **message viewer** showing messages sent to `payments.fraud-detection`, including when each arrived
- A **waiting list viewer** showing payment events waiting to be resent
- Someone who can look up records in the fraud detection system
- Someone who can safely disconnect and reconnect the message topic

Use test payments only. Never enter real customer or card details. Exact screen and button names should be added once these tools are confirmed.

### Scenario 1: A successful payment is sent (AC1)

1. Make a successful test payment for **125.50**.
2. Write down its transaction ID and payment time.
3. Find that transaction ID in the message viewer.

**Expected:**
- There is one message for the payment.
- It shows the correct transaction ID, amount of 125.50, merchant ID, customer ID and payment time.
- It arrived no more than half a second after the payment time.

**Something is wrong if:** the message is missing, late, or has a blank or different value.

☐ Pass ☐ Fail  Notes: ________

### Scenario 2: A declined payment is also sent (AC1, edge case)

1. Make a test payment for **80.00** that will be declined.
2. Write down its transaction ID and payment time.
3. Find that transaction ID in the message viewer.

**Expected:** The payment is declined, but one message still appears within half a second with all five correct details.

**Something is wrong if:** only successful payments appear.

☐ Pass ☐ Fail  Notes: ________

### Scenario 3: The fraud system records the payment (AC2, manual only)

**Do not skip this scenario. No automated test covers it.**

1. Use the transaction ID from Scenario 1.
2. Ask the person with fraud system access to find its fraud evaluation record.
3. Compare the record with the details you wrote down.

**Expected:** A fraud evaluation record exists with the same transaction ID, amount of 125.50, merchant ID, customer ID and payment time. A difference in time zone display is fine if it is the same moment.

**Something is wrong if:** the message appears in the message viewer but there is no fraud evaluation record, or any detail differs. Seeing the message alone is not a pass.

Save a screenshot or record reference as evidence.

☐ Pass ☐ Fail  Evidence: ________

### Scenario 4: Payments continue during an outage (AC3)

**Before starting:** check that the waiting list is empty.

1. Ask the delivery team to disconnect the message topic.
2. Make a successful test payment for **42.00** and write down its details.
3. Check the payment result.
4. Find the transaction in the waiting list viewer.
5. Watch the times of at least three resend attempts.
6. Ask the delivery team to reconnect the topic.
7. After the next resend attempt, check the message viewer and the waiting list.

**Expected:**
- The payment succeeds normally despite the outage.
- Its event appears in the waiting list with the correct details.
- The gaps between resend attempts get longer.
- After reconnection, the message arrives with its original details and payment time.
- The event is no longer waiting to be resent.

**Something is wrong if:** the payment fails or stalls, the event disappears before being sent, or it stays waiting after a successful resend.

**Timing:** ask for short resend gaps in the test environment so this takes under 2 minutes.

**Reset:** confirm the topic is connected and the waiting list is empty.

☐ Pass ☐ Fail  Notes: ________

### Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Behaviour agreed before coding | | | |
| Checked after merge | | | |
| Delivery review | | | |

---

# Completion summary

**Test plan drafted for Publish payment events to the fraud detection system**

- **Automated tests:** 9 unit, 5 integration, 0 NFR
- **AC coverage:** 2 of 3 automated; AC2 manual only
- **Verification script:** 4 scenarios, including 1 edge case and 1 manual gap scenario
- **Test data:** ⚠️ AC2 environment and access gap

**Pipeline state not updated.** After saving the documents, merge these fields into the story's entry in `.github/pipeline-state.json`, and set `updatedAt` to the time of writing:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 14,
    "passing": 0,
    "artefact": "artefacts/2026-03-15-fraud-detection-integration/test-plans/FRAUD-1.1-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The timing record and `workspace/capture-log.md` entry were also not written. The capture entry should record AC2's manual-only handling (source: agent-auto).

**Next step:** Have a fraud operations expert review the verification script, and resolve the five items at the top. **I do not recommend running `/definition-of-ready` until AC2's environment has an owner and its automation gap has been accepted or resolved.**