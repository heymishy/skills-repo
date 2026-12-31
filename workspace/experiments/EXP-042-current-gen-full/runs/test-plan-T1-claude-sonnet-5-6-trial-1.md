# Test plan: PAY-3.1, payment confirmation email

**Choices made for this run**

| Step | Choice |
|---|---|
| Story | PAY-3.1. The review is assumed passed, as it wasn't included. It has 4 Given/When/Then ACs. |
| Stack | Option 1, the repo's configured stack. **I couldn't read `package.json`, so the test runner is unconfirmed.** Tests are written framework-neutrally, and `<TEST_COMMAND>` stands for the real command. |
| Test data | Option 6, mixed: synthetic data plus mocked external services. It is self-contained, with no PCI data. |
| Untestable ACs | None flagged. Real inbox delivery is handled as a manual gap. |
| Browser layout | No AC depends on layout, so no E2E tooling is needed. |

The `templates/` files weren't available, so both layouts follow the skill's own description. Nothing has been saved to disk.

---

## Output 1: Technical test plan

Intended path: `artefacts/2026-03-01-payment-notification-system/test-plans/payment-confirmation-email-test-plan.md`

**Story:** PAY-3.1, send payment confirmation email after successful transaction
**Benefit metric:** BM-PAY-001
**Run command:** `<TEST_COMMAND>` (take it from `package.json` `scripts.test`)

### Test data strategy

- **Source:** synthetic objects built in each test's setup, with test doubles for external services. No shared state.
- **Sensitivity:** no PII, card numbers or real customer data. Addresses use `example.com`.
- **Owner and availability:** the tests generate their own data, so there is no data gap.
- **Doubles:**
  - `FakeEmailService` implements `EmailService`. It records messages and can succeed, reject or never settle.
  - In-memory audit log, retry queue and logger.
  - A controllable clock and a fake SMTP transport.
  - A stubbed payment gateway that returns success or failure.
- **Base fixture:**

| Field | Value |
|---|---|
| Transaction reference | `TXN-TEST-0001` |
| Amount | 4999 minor units, NZD |
| Merchant | `Test Merchant Ltd` |
| Transaction time | `2026-03-15T14:30:00Z` |
| Customer email | `[redacted-email]` |

Apart from `EmailService`, the names used here (`processPayment`, `auditLog`, `retryQueue`, `send`) are proposed. Align them with the codebase.

### AC coverage

| AC | Behaviour | Unit | Integration | Manual |
|---|---|---|---|---|
| AC1 | Email sent within 30 seconds of success | U1, U2 | I1 | S1 |
| AC2 | Failed payment: no email, audit record | U3 | I2 | S2 |
| AC3 | Email body contents | U4 | I1 | S3 |
| AC4 | Outage: payment succeeds, failure logged, retry queued | U5, U6 | I3 | S4, S5 |

### Unit tests

| ID | Name | AC | Precondition | Action | Expected result | Edge case |
|---|---|---|---|---|---|---|
| U1 | sends one confirmation to the registered address when payment succeeds | AC1 | Gateway succeeds, email succeeds | `processPayment`, then drain async work | `send` called exactly once with `to = [redacted-email]` | No |
| U2 | dispatches confirmation within 30s of completion | AC1 | Controllable clock | Complete payment, advance up to 30,000 ms | The send is recorded, and its time minus completion time is 30,000 ms or less | Yes |
| U3 | records an audit entry and sends nothing when payment fails | AC2 | Gateway fails | `processPayment`, drain async work, advance 30s | Audit log has one failure entry for `TXN-TEST-0001`; `send` call count is 0; retry queue is empty | Yes |
| U4 | includes reference, amount, merchant and transaction time in the body | AC3 | Clock set to `14:30:20Z`, later than the transaction time | Build and send the confirmation | Body contains `TXN-TEST-0001`, `NZD 49.99`, `Test Merchant Ltd` and `2026-03-15 14:30 UTC` | No |
| U5 | completes payment, logs and queues when the email send rejects | AC4 | Gateway succeeds, `send` rejects | `processPayment`, drain async work | Result is success; `send` was attempted; a log entry contains `TXN-TEST-0001` and records the delivery failure; retry queue has one entry for that reference | Yes |
| U6 | returns the payment result without waiting for the email | AC4, architecture constraint | `send` never settles | `processPayment` | Resolves with success while the send is still pending, and `send` was called once | Yes |

The amount and date formats in U4 are **assumptions**, because AC3 doesn't define them.

### Integration tests

| ID | Seam | AC | Setup and action | Expected result |
|---|---|---|---|---|
| I1 | Payment service → confirmation builder → real `EmailService` implementation → fake SMTP transport | AC1, AC3 | Successful payment through the composed service | The transport receives one message for the registered address, containing all four AC3 values |
| I2 | Payment service → audit log, with email wired in | AC2 | Failed payment through the composed service | A failure entry is persisted in the in-memory audit store, and the transport receives nothing |
| I3 | SMTP transport error → `EmailService` → logger and retry queue | AC4 | Transport raises a connection error | Payment succeeds; the error reaches the failure handler; the log and queue entry carry `TXN-TEST-0001`; no unhandled rejection |

### TDD check

All tests should fail before implementation. Two risks of a false pass:

- **"No email sent" (U3, I2)** passes trivially before the feature exists. Each test therefore also asserts the audit entry. If the codebase already audits failed payments, U3 and I2 will pass immediately. In that case, label them regression guards.
- **"Payment still succeeds" (U5, U6, I3)** may already be true today. The assertions that `send` was attempted, and for U5 and I3 the log and queue entries, make these tests fail first.

### NFR tests

None. The story states there are no NFRs. AC1's 30-second limit is covered as acceptance behaviour.

### Gap table

| Gap | AC | Gap type | Handling | Residual risk |
|---|---|---|---|---|
| Real SMTP delivery and inbox arrival time | AC1, AC3 | External dependency | Manual S1 and S3 | A test double proves dispatch, not arrival |
| A queued email is eventually sent | AC4 (the AC stops at "queued") | Behaviour not specified | Manual S5 | Emails could stay queued indefinitely with all tests passing |
| Email service hangs rather than errors | AC4 | Behaviour not specified (no send timeout) | U6 covers non-blocking only | A hung send might never be logged or queued |

### Open questions

These don't stop the tests being written, but settle them before coding:

1. **Formats (AC3):** which currency format, date format and time zone should customers see?
2. **Retry policy:** how many attempts, at what interval, and what happens after the last one? Must the queue survive a restart?
3. **Send timeout:** how long before a hung send counts as failed?
4. **AC1 during an outage:** I read the 30-second limit as applying only when the email service is available. Is that right?
5. **Duplicates and missing addresses:** what happens if a payment result is processed twice, or the customer has no registered email? No AC covers either.
6. **NFRs:** "None" is worth a second look for a flow that handles email addresses and payment details, particularly what may be written to logs.

---

## Output 2: AC verification script

Intended path: `artefacts/2026-03-01-payment-notification-system/verification-scripts/payment-confirmation-email-verification.md`

**Before you start**
- Use a test environment, never real customers or real money.
- You need a test customer whose email inbox you can open.
- Ask the development team how to make a test payment fail, how to switch the email service off and on, and how to view the payment records and error records.
- Before coding, read each scenario and confirm it describes what *should* happen. After release, carry it out.

**S1: A successful payment sends an email (AC1)**
1. Make a test payment that succeeds, and note the time.
2. Open the test customer's inbox.

✅ One confirmation email arrives within 30 seconds.
❌ It is broken if no email arrives, it arrives late, it goes to another address, or two arrive.

**S2: A failed payment sends nothing (AC2)**
1. Make a test payment that fails.
2. Wait one minute, then check the inbox.
3. Check the payment records.

✅ No confirmation email arrives, and the failed payment is recorded.
❌ It is broken if any confirmation arrives or there is no record of the failure.

**S3: The email has the right details (AC3)**
1. Open the email from S1.
2. Compare it with the payment you made.

✅ It shows the transaction reference, amount, merchant name, and the date and time of the payment. All four match.
❌ It is broken if any are missing, wrong or unreadable, or if the time is when the email was sent rather than when you paid.

**S4: A payment works while email is down (AC4)**
1. Switch the test email service off.
2. Make a successful test payment.
3. Check the error records and the list of emails waiting to be sent again.
4. Leave the service off and continue straight to S5.

✅ The payment succeeds without noticeable delay. The email failure is recorded with the transaction reference, and the email is waiting to be sent again.
❌ It is broken if the payment fails or hangs, or the email is simply lost.

**S5: The waiting email is sent later (gap check)**
1. Switch the email service back on.
2. Wait for the next retry. The team needs to tell you how long this is.

✅ The email from S4 arrives once, with the correct details.
❌ It is broken if it never arrives or arrives more than once.

**Reset:** make sure the email service is switched back on, and use a new test payment for each scenario except S5.

---

## Pipeline records (not written)

I have no file access here, so **pipeline state has not been updated**. Apply this to PAY-3.1 in `.github/pipeline-state.json` once both files are saved, filling in `updatedAt`:

```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 time of save>",
  "testPlan": {
    "status": "written",
    "totalTests": 9,
    "passing": 0,
    "artefact": "artefacts/2026-03-01-payment-notification-system/test-plans/payment-confirmation-email-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

- **Timing record:** nothing was added to `.github/pipeline-timings.jsonl`, and I have no start time to record.
- **Entry for `workspace/capture-log.md`** (source: agent-auto): "PAY-3.1: real email delivery, eventual retry and hung-send behaviour are not fully covered by automated tests. Negative and non-blocking tests are paired with positive assertions to avoid false passes."

## Summary

The plan has **6 unit, 3 integration and 0 NFR tests** covering all 4 ACs, with 3 gaps. The verification script has 5 scenarios.

**Next step:** have a domain expert check the script and answer the open questions, confirm the test runner, then run `/definition-of-ready`.