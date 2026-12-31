# Test plan: FRAUD-1.1, Publish payment events to the fraud detection system

**Non-interactive run. Decisions taken:**

| Step | Decision | Reason |
|---|---|---|
| Entry check | Passed | Story has 3 ACs in Given/When/Then form. Review run 1 is PASS with 0 findings. |
| Step 2: test runner | Node `assert` scripts run by `npm test` (`node scripts/run-all-tests.js`). No Jest or pytest. | Taken from the repo test setup. `package.json` was not included, so this is the best available source. Confirm before coding. |
| Step 3: test data | Option 6 (mixed). AC1 and AC3 use synthetic data and mocks. Integration uses a Testcontainers broker. AC2 cannot be automated at app layer. | Matches the story's test data guidance. |
| Step 3 follow-up: PCI | Not applicable. All data is synthetic. Payloads are specified as transaction ID, amount, merchant ID, customer ID, and timestamp, with no card data. | Confirm no PAN or CVV is included in the real payload. |
| Step 3a: E2E / layout | No AC is browser-layout-dependent. `hasLayoutDependentGaps: false`, `e2eToolingRequired: false`. | No drag-drop, CSS, or pointer behaviour. |
| Step 4: AC2 untestable | Option 1: manual verification step in the verification script, plus a contract test as a proxy. Recorded as a DEPENDENCY on an E2E environment. | AC2 is the third-party system's behaviour. |

**File writes:** I have no file-writing tool in this run. The artefacts below must be saved to the paths shown, and the state and capture-log entries must be applied manually.

---

## Output 1: Technical test plan

**Save to:** `artefacts/fraud-detection-integration/test-plans/fraud-1-1-publish-payment-events-test-plan.md`

**Runner:** `npm test` → `node scripts/run-all-tests.js`. Plain Node `assert`. Integration tests need Docker for Testcontainers.

### Test data strategy

| Source | Used for | Owner |
|---|---|---|
| Synthetic payment event objects (generated in test setup) | AC1, AC3 unit tests | Self-contained (teardown per test) |
| `MessagePublisher` spy/mock | AC1 unit, AC3 unit | Self-contained |
| Testcontainers broker (Kafka or RabbitMQ) | AC1 integration, AC3 integration | Self-contained (container per run) |
| Test database table for retry queue | AC3 unit and integration | Self-contained (truncate in teardown) |
| Consumer-contract JSON schema for `payments.fraud-detection` | Contract test C1 | **Gap, see below** |
| E2E environment with fraud detection system connected | AC2 (manual) | **Gap, see below** |

> ⚠️ **TEST DATA GAP:** The message schema for `payments.fraud-detection` is not in the artefacts. C1 cannot be written against an agreed contract until the fraud team supplies it. Owner: fraud detection team. Action: obtain schema or record RISK-ACCEPT.
>
> ⚠️ **DEPENDENCY:** Docker must be available in CI for Testcontainers. Owner: platform. Action: confirm before `/definition-of-ready`.
>
> ⚠️ **DEPENDENCY:** A non-production E2E environment with the fraud detection system connected to the payment service. Owner: not named. Action: confirm before AC2 can be verified.

### AC coverage table

| AC | Unit | Integration | Contract | Manual (verification script) | Covered? |
|---|---|---|---|---|---|
| AC1: message published with 5 fields within 500ms, success and failure | U1, U2, U3 | I1, I2 | C1 | Scenarios 1–3 | Yes |
| AC2: fraud system records evaluation with correct fields | — | — | C1 (proxy only) | Scenario 4 🔴 | **Partial. See gap G1.** |
| AC3: retry queue on topic outage, transaction unaffected, exponential backoff | U4, U5, U6, U7, U8 | I3, I4, I5 | — | Scenario 5 | Yes |

### Unit tests

Run with `npm test`. All use a `MessagePublisher` spy and an injected clock and scheduler.

**U1: publishes success event with all five fields to `payments.fraud-detection`**
- AC: AC1
- Precondition: synthetic successful payment event, spy publisher
- Action: process the payment event
- Expected: spy called once with topic `payments.fraud-detection`, and payload has `transactionId`, `amount`, `merchantId`, `customerId`, `timestamp` matching the event
- Edge case: no

**U2: publishes failed-payment event with all five fields**
- AC: AC1
- Precondition: synthetic failed payment event, spy publisher
- Action: process the payment event
- Expected: as U1. A failed payment is still published.
- Edge case: yes (failed outcome)

**U3: message timestamp is the event occurrence time, not publish time**
- AC: AC1
- Precondition: injected clock fixed at T0 for event creation, advanced to T0+200ms before publish
- Action: process the payment event
- Expected: payload `timestamp` equals T0
- Edge case: yes (clock skew between creation and publish)

**U4: publisher call occurs in the same processing cycle as the event**
- AC: AC1
- Precondition: spy publisher with synchronous resolve
- Action: process the payment event
- Expected: publish invoked before the processing function returns or resolves. No deferred publish outside the event flow.
- Edge case: no

**U5: on topic unavailable, event is written to the retry queue**
- AC: AC3
- Precondition: spy publisher rejects with a "topic unavailable" error; test DB retry table empty
- Action: process the payment event
- Expected: one row in the retry table containing the full event payload and a retry count of 0
- Edge case: no

**U6: payment transaction succeeds when publish fails**
- AC: AC3
- Precondition: spy publisher is **called and rejects** (asserted), payment is valid
- Action: process the payment
- Expected: payment result is success, and the spy was called. The spy assertion stops this test passing before implementation, because the current code never calls the publisher.
- Edge case: yes

**U7: retry intervals increase with each attempt (exponential backoff)**
- AC: AC3
- Precondition: retry scheduler with injected fake timers; topic unavailable for 5 attempts
- Action: record delay before each retry
- Expected: each delay is strictly greater than the previous one. Growth is at least 1.5× per attempt. Exact base and cap values are not asserted because the story does not specify them (see flag F2).
- Edge case: yes

**U8: queued event is delivered and removed once topic is available**
- AC: AC3
- Precondition: one row in retry table; spy publisher now resolves
- Action: run the retry scheduler once
- Expected: spy called with the queued payload; retry row removed
- Edge case: no

**U9: queued event is kept if publish fails during retry**
- AC: AC3
- Precondition: one row in retry table; spy publisher rejects
- Action: run the retry scheduler once
- Expected: row still present; retry count incremented by 1
- Edge case: yes

### Integration tests

Run with `npm test`. Requires Docker. Use a Testcontainers broker and a real retry table.

**I1: successful payment event arrives on the topic with correct fields** (seam: payment service → `MessagePublisher` adapter → broker)
- AC: AC1
- Precondition: broker container running; test consumer subscribed to `payments.fraud-detection`
- Action: process a synthetic successful payment
- Expected: consumer receives one message with all five fields matching the event
- Edge case: no

**I2: publish is acknowledged within 500ms of the event**
- AC: AC1 (the 500ms threshold is part of AC1, not an NFR. See flag F1.)
- Precondition: broker container warm (one warm-up publish before timing)
- Action: record time from event occurrence to broker acknowledgement
- Expected: elapsed time < 500ms
- Edge case: single-sample threshold. Can be flaky on shared CI runners. See flag F3.

**I3: topic outage produces a persisted retry row and the payment still succeeds**
- AC: AC3
- Precondition: broker container stopped or paused
- Action: process a synthetic payment
- Expected: payment succeeds; one row in the retry table with the full event payload
- Edge case: no

**I4: queued event is delivered after broker recovers**
- AC: AC3
- Precondition: one queued row from I3; broker restarted
- Action: run retry scheduler until delivery or a timeout of 60 seconds
- Expected: consumer receives the event with correct fields; retry row removed
- Edge case: yes (timeout bound)

**I5: retry row survives a service restart**
- AC: AC3
- Precondition: one queued row; service process stopped
- Action: restart service process
- Expected: row still present; retry resumes
- Edge case: yes (persistence requirement from architecture constraints)

### Contract test

**C1: payload conforms to the agreed `payments.fraud-detection` message schema**
- AC: AC1, AC2 (proxy)
- Precondition: schema file from fraud team. **Blocked until schema is supplied.**
- Action: validate the payload from U1 and I1 against the schema
- Expected: validation passes for success and failure events
- Edge case: no
- Note: this is the only automated check that protects AC2 at the application boundary.

### NFR tests

None. The story states "None for this story." No NFR tests are written.

The 500ms latency bound is an AC1 requirement and is tested in I2 only. It is not an NFR test.

### Gap table

| ID | AC | Gap type | Handling | Risk | Action / owner |
|---|---|---|---|---|---|
| G1 | AC2 | External system: fraud detection records the evaluation. Not automatable at app layer. | Manual scenario 4 (🔴) plus contract test C1 as proxy | Fraud recording defects are not caught by CI | DEPENDENCY: E2E environment. Owner TBC. Record in `/decisions`. |

No `CSS-layout-dependent` gaps.

### Flags for the story author

- **F1:** The 500ms threshold is in AC1, not in the NFR section. It is tested in I2. Confirm this is intended, or move it to an NFR.
- **F2:** Backoff parameters (base interval, cap, maximum attempts, maximum queue age) are not specified. U7 tests growth only. Decide whether an unbounded retry queue is acceptable.
- **F3:** I2 is a single-sample timing test and may be flaky on shared CI.
- **F4:** Duplicate delivery is possible. A retry after an ambiguous failure could send the same event twice and double-count in fraud evaluation. Not in the ACs. Decide whether consumers must be idempotent (see capture log).
- **F5:** Ordering across retried and new events is not specified.

---

## Output 2: AC verification script

**Save to:** `artefacts/fraud-detection-integration/verification-scripts/fraud-1-1-publish-payment-events-verification.md`

**Purpose:** pre-code sign-off, post-merge smoke test, and delivery review.

**Automated checks:** run `npm test`. This runs the unit, integration, and contract tests. Integration tests need Docker running.

**Setup:** a non-production environment where the payment service can be run. For scenario 4, the fraud detection system must also be connected.

**Reset between scenarios:** restore the message topic to available, and clear any queued events from the retry table.

### Scenario 1: successful payment is sent to fraud detection (AC1) — automated: U1, I1

1. Make a successful payment of 25.00 for test merchant `M-TEST-01` and test customer `C-TEST-01`.
2. **Expected:** a message appears on `payments.fraud-detection` containing the transaction ID, `25.00`, `M-TEST-01`, `C-TEST-01`, and the time of the payment.
3. **Not expected:** a missing field, a different amount, or a timestamp from a different time.

### Scenario 2: failed payment is also sent (AC1) — automated: U2

1. Make a payment that is declined, for example with a test declined card.
2. **Expected:** the same message is published, with all five fields, and the result shows the failed outcome.

### Scenario 3: message is sent within half a second (AC1) — automated: I2

1. Make a successful payment and note the time you pressed Pay.
2. **Expected:** the message appears on the topic within 500 milliseconds.
3. **Not expected:** a delay over half a second.

### Scenario 4: fraud detection records the evaluation (AC2) 🔴 — manual only

> 🔴 **Manual only.** No automated test covers this. Do not skip at smoke test time.

1. In the connected E2E environment, make a successful payment for `M-TEST-01` and `C-TEST-01` at 25.00.
2. Open the fraud detection system's evaluation record for that transaction ID.
3. **Expected:** the record shows the same transaction ID, amount `25.00`, merchant `M-TEST-01`, customer `C-TEST-01`, and a timestamp matching the payment.
4. **Negative check:** if any field is missing, has a different value, or the record does not appear within a reasonable time, the story fails.

### Scenario 5: payment succeeds during a topic outage and the event is kept (AC3) — automated: U5, U6, I3, I4

1. Make the `payments.fraud-detection` topic unavailable, for example by stopping the broker in the test environment.
2. Make a successful payment of 25.00.
3. **Expected:** the payment completes and shows as successful to the customer.
4. **Expected:** the event is held in the retry queue. It is not lost.
5. Restore the topic.
6. **Expected:** within the retry window, the event arrives on `payments.fraud-detection` with the correct fields, and the retry queue is empty.
7. **Negative check:** if the payment fails because the topic is down, or the event is lost after the topic recovers, the story fails.

### Scenario 6: retries get further apart (AC3) — automated: U7

1. Keep the topic unavailable for several retry attempts.
2. **Expected:** each retry happens after a longer wait than the one before.
3. **Negative check:** if retries happen at a fixed or shrinking interval, the story fails.

---

## Test-run state for pipeline

**Test count:** 9 unit, 5 integration, 1 contract = 15 tests. All must fail before implementation.

**TDD note:** tests are designed to fail now. U6 asserts the publisher was called, so it fails before implementation.

---

## Pipeline state update (apply to `.github/pipeline-state.json`)

```json
{
  "stage": "test-plan",
  "updatedAt": "[ISO 8601 time of this run]",
  "testPlan": {
    "status": "written",
    "totalTests": 15,
    "passing": 0,
    "artefact": "artefacts/fraud-detection-integration/test-plans/fraud-1-1-publish-payment-events-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

**Not applied:** I could not write this file. Apply it manually. Set `updatedAt` to the run time.

**Timing record:** not appended. Run `appendTimingRecord({skill: "test-plan", featureSlug: "fraud-detection-integration", storySlug: "fraud-1-1-publish-payment-events", stage: "test-plan", startedAt: [time this run began]})`.

---

## Capture log entries (append to `workspace/capture-log.md`, source: agent-auto)

- **Untestable gap (AC2):** recorded as manual scenario 4 🔴 and contract test C1 as proxy. Needs DEPENDENCY on E2E environment.
- **Test design choice:** U6 asserts publisher invocation so it fails before implementation.
- **Test design choice:** I2 timing threshold is single-sample. Revisit if flaky.
- **Open question (F4):** duplicate delivery on retry is not covered by any AC. Decide whether consumer idempotency is required.
- **Open question (F2):** backoff parameters and maximum retry duration are unspecified.
- **Open question (F5):** ordering of retried events relative to new events is unspecified.

---

## Completion

**Test plan complete for Publish payment events to the fraud detection system ✅** (files not written. Save as above.)

- Technical test plan: 9 unit, 5 integration, 1 contract, 0 NFR. 3 of 3 ACs covered, with AC2 partially covered (gap G1).
- Verification script: 6 scenarios, including 1 🔴 manual scenario for AC2.
- Test data: mixed. Gaps: fraud message schema, Docker in CI, E2E environment owner.

**Next step:** the fraud detection team should review scenario 4 and confirm the expected evaluation fields. This is the human gate before coding. Then run `/definition-of-ready`. Resolve the three gaps first, or record them in `/decisions`.