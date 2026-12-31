# Test plan: PAY-3.1, payment confirmation email

**Nothing has been saved.** I have no file tools in this run, so both outputs are below for you to save. The pipeline state is not updated.

**Entry check:** passed. The review shows PASS with 0 HIGH findings, the story has 4 Given/When/Then ACs, and I assumed the story artefact exists at its expected path.

**Choices made for you**

| Step | Choice |
|---|---|
| Story | PAY-3.1 confirmed |
| Test context | 1, the repo setup: `npm test` → `node scripts/run-all-tests.js`, plain Node with `assert` (as you described it; I couldn't read `package.json`) |
| Test data | 6, mixed: synthetic data plus a stubbed email service. No PCI or sensitive data. |
| Browser-layout check | No AC depends on layout, so no Playwright tests are needed |
| Untestable ACs | None. Real inbox delivery (AC1, AC3) is covered by a manual step. |

---

## Output 1: Technical test plan

Save to `artefacts/2026-03-01-payment-notification-system/test-plans/pay-3.1-payment-confirmation-email-test-plan.md`

I couldn't read `templates/`, so check the layout against `templates/test-plan.md`.

### Test data strategy

- **Source:** synthetic, generated in each test. Each test creates its own stubs and shares no state.
- **Owner:** self-contained. No data gaps.
- **PCI/sensitivity:** none. No real customer data, card data or real email sending.
- **Base success fixture:** reference `TXN-TEST-0001`, amount `NZD 42.50`, merchant `Test Merchant Ltd`, completed `2026-03-15T14:05:00Z`, email `[redacted-email]`.

### Assumed interfaces

The story names only the `EmailService` interface. The rest are assumptions; if the codebase differs, change the names and keep the assertions.

- `processPaymentResult(payment)` on a payment service built with `{ emailService, auditLog, logger, retryQueue }`
- `emailService.send({ to, subject, body })`, returning a promise
- `SmtpEmailService({ transport })` as the real adapter
- `retryQueue.enqueue(message)` and `retryQueue.processPending()`

Suggested files are `tests/pay-3.1-unit.js` and `tests/pay-3.1-integration.js`. Make sure `scripts/run-all-tests.js` runs them.

All tests must fail now because the behaviour doesn't exist yet. If any passes before implementation, investigate it.

### AC coverage

| AC | Unit | Integration | Manual scenario |
|---|---|---|---|
| AC1: send within 30 s | U1, U2 | I1 | 1, 6 |
| AC2: failed payment | U3 | none | 2 |
| AC3: email content | U4 | I1 | 3, 6 |
| AC4: email service down | U5–U9 | I2, I3 | 4, 5 |

### Unit tests

| ID | Test name | Precondition and action | Expected result | Edge |
|---|---|---|---|---|
| U1 | sends one confirmation to the registered address on success | Process the success fixture | `send` called exactly once, with `to === '[redacted-email]'` | No |
| U2 | dispatches promptly after a successful payment | Process the success fixture, then poll the stub for up to 1,000 ms | `send` is called within that window. This is deliberately stricter than 30 s, to keep the test fast. | No |
| U3 | sends nothing and records an audit entry on failed payment | Process a failed payment, reference `TXN-TEST-0002`, then let pending async work run | `send` call count 0; nothing queued; one audit entry containing `TXN-TEST-0002` and a failed status | Yes |
| U4 | includes all four transaction details in the body | Process two successful payments with different values for all four fields | Each body contains its own reference, `NZD 42.50`-style amount, merchant name and timestamp, and none of the other payment's reference | No |
| U5 | completes the payment when send rejects | `send` rejects with `Error('SMTP unavailable')` | `processPaymentResult` resolves with a success status; no unhandled rejection | Yes |
| U6 | logs delivery failure with the transaction reference | Same as U5, then let pending async work run | An error log entry identifies an email delivery failure and contains `TXN-TEST-0001` | Yes |
| U7 | queues the failed email for retry | Same as U5 | `enqueue` called once, with the same recipient and body and reference `TXN-TEST-0001` | Yes |
| U8 | does not wait for a hanging email service | `send` returns a promise that never settles; race processing against a 1,000 ms timer | Processing resolves with success before the timer | Yes |
| U9 | completes the payment when send throws synchronously | `send` throws before returning a promise; let pending async work run | Success status returned; failure logged with the reference; email queued once | Yes |

### Integration tests

All three use the real payment service and `SmtpEmailService`, with a fake SMTP transport.

| ID | Seam | Action | Expected result |
|---|---|---|---|
| I1 | Payment service → adapter → transport | Process the success fixture | Transport receives one message to `[redacted-email]` containing all four details |
| I2 | Transport failure → payment service → log and queue | Transport rejects with a connection error | Payment succeeds; failure logged with the reference; one item queued |
| I3 | Retry queue → adapter → transport | After I2's failure, restore the transport and call `processPending()` twice | Exactly one successful message is sent with the original content; the queue is empty |

### NFR tests

None. The story states there are no NFRs.

### Gaps

| AC | Gap | Gap type | Handling |
|---|---|---|---|
| AC1 | Arrival in a real inbox within 30 s is not tested; automated tests stop at the stubbed gateway | External dependency | Manual scenario 6 |
| AC3 | Appearance of the delivered email in a real mail client is not tested | External dependency | Manual scenario 6 |

### Open questions

These don't block the tests above, but confirm them before coding:

1. **Formats:** the story doesn't define currency or date/time display, or a time zone. U4 assumes `NZD 42.50` and the UTC ISO timestamp. If customers should see local time, change U4.
2. **Retry policy:** there is no retry limit, interval or behaviour after final failure. Only queuing and one successful retry are tested.
3. **Hanging service:** U8 shows the payment isn't blocked, but no send timeout is defined. A send that never settles might never be logged or queued, which AC4 may intend to cover.
4. **Duplicates:** nothing says what happens if the same successful payment is processed twice.

---

## Output 2: AC verification script

Save to `artefacts/2026-03-01-payment-notification-system/verification-scripts/pay-3.1-payment-confirmation-email-verification.md`

**Before you start**
- Use a test environment only, with test payments and a test email inbox you can open.
- Ask a developer to help with making a payment fail, turning the email service off and on, and showing you the records.
- Developers can run the automated checks with `npm test`.
- Use a new payment for each scenario, and check the email service is on before starting.

**1. A successful payment sends an email (AC1)**
1. Make a test payment that succeeds, using your test email address. Note the time.
2. Watch the inbox.

Expected: exactly one confirmation email arrives within 30 seconds.

**2. A failed payment sends nothing (AC2)**
1. Make a test payment that fails.
2. Wait two minutes and check the inbox.
3. Ask the developer to show you the payment audit record.

Expected: no confirmation email arrives, and the record shows this payment failed.

**3. The email has the right details (AC3)**
1. Make a successful payment and write down the reference, amount, merchant name, date and time.
2. Open the email.

Expected: all four details are in the body of the email and match what you wrote down (date and time count as one detail). Check the currency and time zone make sense to a customer.

**4. Email service off (AC4)**
1. Ask the developer to turn the email service off.
2. Make a successful payment.

Expected: the payment still shows as successful, without an error or long wait. The developer can show a record of the failed email with your payment reference, and the email waiting to be sent again.

**5. Email sent after the service returns (AC4)**
1. Continue from scenario 4. Ask the developer to turn the email service on and run or wait for the retry.
2. Check the inbox.

Expected: the email for that payment arrives once, with the correct details. No second copy appears.

**6. Real delivery check (manual only, AC1 and AC3)**
1. With the real email service connected in the test environment, make a successful payment to a test inbox.
2. Time the arrival, then open the email on a computer and a phone. Check the junk folder if it is missing.

Expected: it reaches the inbox within 30 seconds and all details are readable. Arrival in junk or missing details is a failure.

---

## Completion

**Test plan complete for PAY-3.1:** 9 unit, 3 integration and 0 NFR tests covering all 4 ACs, with 2 manual-only gaps. The script has 6 scenarios. Test data is synthetic and ready.

**Still to record**
- **`.github/pipeline-state.json`, for PAY-3.1:**
  - `stage: "test-plan"`, `updatedAt: <time of save>`, `health: "green"`
  - `testPlan: { "status": "written", "totalTests": 12, "passing": 0, "artefact": "artefacts/2026-03-01-payment-notification-system/test-plans/pay-3.1-payment-confirmation-email-test-plan.md" }`
  - `acTotal: 4`, `acVerified: 0`
  - `hasLayoutDependentGaps: false`, `e2eToolingRequired: false`
- **`workspace/capture-log.md` (source: agent-auto):** "PAY-3.1: real SMTP delivery and mail client appearance are manual-only; automated tests stub the gateway. U2 uses a 1 s dispatch window for AC1's 30 s limit."
- **`.github/pipeline-timings.jsonl`:** no record was appended, as I couldn't capture a start time or run the script.

**Next step:** have a domain expert confirm the verification script and the open questions, then run `/definition-of-ready`.