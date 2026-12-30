I can't read `package.json` or write files in this environment, so the outputs below are the full artefact contents, ready to save. The state update and capture-log entries are also listed for you to apply. Nothing has been written to disk, and the pipeline state has not been updated.

## Decisions made (non-interactive run)

| Step | Decision | Reason |
|---|---|---|
| Entry check | Passed (assumed) | Story has 3 ACs in Given/When/Then. Review PASS assumed per your note. |
| Step 2: test context | **Option 1**, repo config | **Unconfirmed:** I could not read `package.json`. The runner is shown as `<CONFIRMED_TEST_CMD>` and must be filled in before any command is run. |
| Step 3: test data | **Option 6, mixed** | AC1/AC3 use synthetic events, a mocked publisher, and a Testcontainers Kafka broker. AC2 needs a shared E2E environment. |
| Step 3 follow-up | Not triggered | Events are synthetic, not de-identified production data. The stated event fields contain no PAN or CVV. Confirm the schema excludes card data. |
| Step 3a: layout | None triggered | No AC involves CSS layout, drag-drop, or pointer position. |
| Step 4: AC coverage | **AC2 flagged, option 1** | Untestable at application layer. Handled as a 🔴 manual verification step plus an app-side schema contract test. |

---

## Output 1: Technical test plan

**Path:** `artefacts/fraud-detection-integration/test-plans/fraud-1-1-publish-payment-events-test-plan.md`

**Story:** FRAUD-1.1 — Publish payment events to the fraud detection system
**Benefit metric:** BM-FRAUD-001 (Reduce fraud loss rate)
**Status:** All tests written to fail. No implementation exists yet.

### Test data strategy

- **Synthetic events:** `buildPaymentEvent({ status: 'succeeded' | 'failed', ...overrides })` generates transactionId, amount, merchantId, customerId, and timestamp in setup. Teardown is not required.
- **Publisher:** `MessagePublisher` is replaced by a spy or mock in unit tests.
- **Broker:** Testcontainers Kafka for integration tests. Use the repo's existing broker setup if one exists.
- **Fraud system:** Not accessed by any test in this plan. AC2 is verified through the contract test and the manual scenario (see gap table).
- **PCI / sensitivity:** Event fields contain no card data. Confirm the schema agreed with the fraud team excludes PAN and CVV.
- **Gaps:** None for automated tests. A shared E2E environment with the fraud system is a dependency for the AC2 manual check.

### AC coverage

| AC | Summary | Unit | Integration | Manual | Status |
|---|---|---|---|---|---|
| AC1 | Publish event (success or failure) with required fields within 500ms | UT-1.1, UT-1.2, UT-1.3 | IT-1.1, IT-1.2 | — | Covered |
| AC2 | Fraud system records correct evaluation event | — | IT-2.1 (schema contract only) | S3 🔴 | **Gap** (see below) |
| AC3 | Retry queue on topic outage; transaction unaffected; exponential backoff | UT-3.1 to UT-3.6 | IT-3.1 | S4 | Covered |

### Gap table

| AC | Gap type | Handling | Owner | Risk |
|---|---|---|---|---|
| AC2 | External-system dependency: fraud system is a separate third-party service, not testable from the payment service | Contract test IT-2.1 covers the published message shape. Manual scenario S3 covers end-to-end recording. | QA + fraud team | Shared E2E environment must exist before S3 can run. Add to `/decisions` as DEPENDENCY. |

No CSS-layout-dependent gaps.

### Unit tests

**UT-1.1: publishes successful payment event with all required fields (AC1)**
- Precondition: publisher spy; synthetic event with `status: 'succeeded'`.
- Action: process payment.
- Expected: `publisher.publish` called once with topic `payments.fraud-detection` and payload containing `transactionId`, `amount`, `merchantId`, `customerId`, `timestamp`, all equal to the input.
- Currently fails: publisher not wired to payment flow.

**UT-1.2: publishes failed payment event with all required fields (AC1)**
- As UT-1.1, with `status: 'failed'`. Expected: same fields published. A failed payment must still produce an event.

**UT-1.3: publish invocation occurs within 500ms of the payment event (AC1)**
- Precondition: fake clock; publisher stub resolves immediately.
- Action: process event; record event time and publish-call time.
- Expected: publish-call time minus event time ≤ 500ms.
- Note: this measures invocation latency only. Broker acknowledgement latency is measured in IT-1.1.

**UT-3.1: publish failure writes event to retry queue; transaction succeeds (AC3)**
- Precondition: publisher stub rejects with `TopicUnavailable`.
- Action: process payment.
- Expected: payment service returns success; the transaction is committed; one row exists in the retry table with status `pending` and the full payload.

**UT-3.2: retry row stores the complete payload (AC3)**
- Expected: stored payload is deep-equal to the published payload that would have been sent.

**UT-3.3: retry worker applies exponential backoff (AC3)**
- Precondition: fake clock; publisher rejects on every attempt.
- Expected: retry delays are 1s, 2s, 4s, 8s (doubling). The cap is not specified in AC3 and is set as a configurable constant; see open questions.

**UT-3.4: retry worker publishes and marks row sent when topic recovers (AC3)**
- Precondition: publisher rejects twice, then resolves.
- Expected: publish succeeds on third attempt; row status becomes `sent`; no further retries scheduled.

**UT-3.5: payment transaction is not rolled back when publish fails (AC3)**
- Precondition: publisher throws synchronously.
- Expected: transaction commit is not reversed; no exception propagates to the caller.

**UT-3.6: publisher timeout is treated as failure (AC3, edge)**
- Precondition: publisher never resolves; timeout configured.
- Expected: timeout triggers the retry path (UT-3.1 behaviour).

### Integration tests

Broker: Testcontainers Kafka. Topic: `payments.fraud-detection`.

**IT-1.1: successful payment reaches the topic with correct fields (AC1)**
- Action: process a succeeded payment against a real broker.
- Expected: a test consumer reads one message with exact field values. Broker acknowledgement occurs within 500ms of the event.

**IT-1.2: failed payment reaches the topic with correct fields (AC1)**
- As IT-1.1 with a failed payment.

**IT-2.1: published message conforms to the agreed consumer schema (AC2, contract)**
- Precondition: JSON schema file shared with the fraud team.
- Expected: message validates against the schema; field names and types match exactly.
- Scope: this proves the message is correct. It does not prove the fraud system records it. That is S3.

**IT-3.1: outage and recovery (AC3)**
- Action: stop the broker container; process a payment; confirm success; restart broker; wait for retry worker.
- Expected: payment returns success during outage; retry row exists while down; after restart, the transaction ID appears on the topic.
- Duplicates: at-least-once delivery is accepted. The test asserts the expected transaction ID is present at least once and logs the count.

### NFR tests

None. The story states "None for this story." The 500ms timing in AC1 is an AC-level assertion and is covered by UT-1.3 and IT-1.1.

### Summary

- Unit: 9
- Integration: 4
- NFR: 0
- Total: 13
- ACs covered automatically: 2 of 3 (AC2 partial via contract only)

---

## Output 2: AC verification script

**Path:** `artefacts/fraud-detection-integration/verification-scripts/fraud-1-1-publish-payment-events-verification.md`

**Story:** FRAUD-1.1 — Publish payment events to the fraud detection system
**Purpose:** Pre-code sign-off, post-merge smoke test, and delivery review.
**Scenarios marked 🔴 must not be skipped at smoke test.**

### Setup

1. Use the shared test environment where the payment service and fraud detection system are both connected.
2. Have access to the fraud team's evaluation records and to the `payments.fraud-detection` topic viewer.
3. Automated checks (for the developer, not required for sign-off): run `<CONFIRMED_TEST_CMD>`. This command must be confirmed from `package.json` before use.

### Scenario S1: successful payment is published (AC1)

1. Make a test payment that succeeds. Note the transaction ID, amount, merchant ID, customer ID, and time.
2. Open the `payments.fraud-detection` topic viewer.
3. Find the message for that transaction ID.

**Expected:** One message exists. It contains the transaction ID, amount, merchant ID, customer ID, and an event timestamp. The message appears within half a second of the payment.

**Fail if:** no message appears, a field is missing or different, or the message arrives more than half a second after the payment.

### Scenario S2: failed payment is published (AC1)

1. Make a test payment that is declined.
2. Find its message in the topic viewer.

**Expected:** One message exists with the same fields as S1. A declined payment still produces an event.

**Fail if:** no message appears for the declined payment.

### Scenario S3 🔴: fraud system records the evaluation (AC2)

Pre-condition: S1 has been run and its message is visible.

1. Open the fraud team's evaluation records.
2. Search for the transaction ID from S1.

**Expected:** An evaluation record exists. Its transaction ID, amount, merchant ID, customer ID, and timestamp match the values from S1 exactly.

**Fail if:** no record appears; any value differs; or the timestamp differs from the payment time.

**Note:** This scenario cannot be automated in the payment service. It must be run in the shared environment.

### Scenario S4 🔴: payment succeeds while the fraud topic is down (AC3)

1. Ask the test environment owner to make the `payments.fraud-detection` topic unavailable.
2. Make a test payment.

**Expected:** The customer sees the normal payment success. The payment is not delayed or declined.

**Fail if:** the payment fails or shows an error because of the topic outage.

3. Ask the environment owner to restore the topic.
4. Wait up to 5 minutes. Check the topic viewer for the transaction from step 2.

**Expected:** The message appears on the topic. It has the same fields as S1.

**Fail if:** the message does not appear within 5 minutes.

**Note:** The message may appear more than once. Duplicates are acceptable for this story but must be recorded.

---

## Pipeline state update (not applied — apply to the project repository)

Update `.github/pipeline-state.json` for story FRAUD-1.1:

```json
{
  "stage": "test-plan",
  "updatedAt": "<current ISO 8601 timestamp>",
  "testPlan": {
    "status": "written",
    "totalTests": 13,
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

**Timing record:** not appended. Run `appendTimingRecord({skill: "test-plan", featureSlug: "fraud-detection-integration", storySlug: "fraud-1-1-publish-payment-events", stage: "test-plan", startedAt: <time you began this story>})` from `scripts/lib/pipeline-timings.js`.

**Pipeline state update:** not completed in this run. Pipeline state update ✅ can only be claimed after the write is done.

## Capture-log entries (not written — add to `workspace/capture-log.md`, source: agent-auto)

- **AC2 untestable at app layer.** Fraud system is external. Handled by contract test IT-2.1 and manual scenario S3. Gap logged for `/decisions` as DEPENDENCY on a shared E2E environment.
- **AC3 retry has no cap.** The AC says "until the topic becomes available," which is unbounded. Configurable cap set in UT-3.3. Operator decision needed on max attempts and dead-letter behaviour.
- **At-least-once delivery.** Retries can produce duplicate messages. The fraud consumer must deduplicate on transaction ID. Confirm this with the fraud team.
- **500ms measured two ways.** UT-1.3 measures publish invocation; IT-1.1 measures broker acknowledgement. Confirm which measure the story owner intends.
- **Test runner unconfirmed.** `package.json` was not read. Replace `<CONFIRMED_TEST_CMD>` before any automated verification runs.