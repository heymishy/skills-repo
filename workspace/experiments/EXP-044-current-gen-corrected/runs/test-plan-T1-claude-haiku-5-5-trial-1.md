# Test plan: Send payment confirmation email after successful transaction (PAY-3.1)

I can't write files in this run, so both artefacts are below. Save them to the paths shown.

**Entry conditions:** Story loaded with 4 ACs in Given/When/Then format. Review run 1 is PASS with 0 HIGH, 0 MEDIUM and 0 LOW findings.

**Decisions taken without operator input:**
- **Test runner:** `package.json` was not provided. I used the repo setup given in the brief: `npm test` runs `node scripts/run-all-tests.js`, with plain Node `assert` scripts. Playwright is used only for browser tests, which this story does not need.
- **Test data:** Option 1, synthetic and self-contained. The brief says all data is synthetic and there is no PCI scope.
- **E2E:** Not required. None of the ACs depend on CSS layout or rendered position, so there are no layout-dependent gaps.
- **Test data gap:** None.

**Assumption to check:** I could not read `scripts/run-all-tests.js`, so I don't know how it discovers test files. The file paths below assume it picks up `tests/unit/*.test.js` and `tests/integration/*.test.js`. Confirm this before the coding agent starts.

---

## Output 1: Technical test plan

Save to: `artefacts/payment-notification-system/test-plans/payment-confirmation-email-test-plan.md`

### Test data strategy
- **Source:** Synthetic (option 1), generated in each test's setup.
- **Contents:** Mock payment objects, fake registered email addresses (for example `[redacted-email]`), fake transaction references (for example `TXN-TEST-0001`), and a fake merchant name.
- **Sensitivity:** No PII, no real customer data, no PCI scope.
- **Ownership:** Self-contained. Each test creates and tears down its own data.
- **Test doubles:** `EmailService` is replaced with an in-memory stub that records calls. It can be switched to reject or to never resolve. No real SMTP calls are made.
- **Clock:** Dispatch timing is tested with an injected clock, not wall-clock sleeps.

### AC coverage table

| AC | Summary | Unit | Integration | NFR | Manual |
|----|---------|------|-------------|-----|--------|
| AC1 | Success sends email to registered address within 30s | U1, U2 | I1 | n/a | Scenario 1 |
| AC2 | Failure sends no email and is audit-logged | U3, U4 | I2 | n/a | Scenario 2 |
| AC3 | Email body has reference, amount, merchant, date/time | U5 | I1 | n/a | Scenario 3 |
| AC4 | Email outage does not fail payment; logged and queued | U6, U7 | I3 | n/a | Scenario 4 |

Architecture constraint (not an AC): email dispatch must not block payment processing. Covered by I4.

### NFR tests
None. The story states "None for this story", so no NFR tests are written.

### Unit tests

**U1: sends one confirmation email to the registered address on success** (AC1)
- Precondition: `EmailService` stub recording calls. Payment result has status `SUCCESS`, reference `TXN-TEST-0001`, registered address `[redacted-email]`.
- Action: `PaymentResultProcessor.process(successResult)`.
- Expected: stub has exactly 1 call, with `to === '[redacted-email]'`.
- Edge case: no.
- Expected failure now: `Cannot find module` for the processor.

**U2: dispatch occurs within 30 seconds of transaction completion** (AC1)
- Precondition: Injected clock. `completedAt` is `T`.
- Action: process the success result, advancing the clock to dispatch time.
- Expected: dispatch timestamp minus `completedAt` is `<= 30000` ms.
- Edge case: yes. A dispatch at exactly 30000 ms passes. A dispatch at 30001 ms fails.

**U3: failed transaction sends no email and writes an audit entry** (AC2)
- Precondition: Stub. Payment result has status `FAILED`, reference `TXN-TEST-0002`.
- Action: process the failed result.
- Expected: stub has 0 calls. Audit log contains one entry with reference `TXN-TEST-0002` and status `FAILED`.
- Edge case: no.

**U4: every non-success status sends no email** (AC2)
- Precondition: Stub.
- Action: process results with statuses `DECLINED`, `ERROR`, and `TIMEOUT`, one at a time.
- Expected: stub has 0 calls after each.
- Edge case: yes, this covers the non-success statuses. Note: the brief names only "fails", so the exact status list must be confirmed against the payment service's status enum.

**U5: email body contains reference, amount, merchant name and date/time** (AC3)
- Precondition: Stub. Success result with reference `TXN-TEST-0001`, amount `10.50` NZD in minor units `1050`, merchant `Test Merchant Ltd`, `completedAt` `2026-03-10T09:15:00Z`.
- Action: process the success result. Read the body from the stub's recorded call.
- Expected: body contains `TXN-TEST-0001`, `10.50`, `Test Merchant Ltd`, and a date/time for `2026-03-10` at `09:15`.
- Edge case: yes, the minor-unit formatting. Exact display format for amount and date is an open question (see Verification script).

**U6: email failure does not fail the payment and is logged with the reference** (AC4)
- Precondition: Stub set to reject with `Error('ECONNREFUSED')`. Success result with reference `TXN-TEST-0003`.
- Action: process the success result.
- Expected: returned result status is `SUCCESS`. Log contains an entry with reference `TXN-TEST-0003` and the failure reason.
- Edge case: no.

**U7: failed email is queued for retry** (AC4)
- Precondition: As U6.
- Action: process the success result, then run the retry queue once with the stub now succeeding.
- Expected: retry queue contained `TXN-TEST-0003` before the run. After the run, the stub has 1 successful call for that reference and the queue no longer contains it.
- Edge case: no. Retry count and backoff are not specified in the brief, so this test does not assert them.

### Integration tests

**I1: successful payment end-to-end produces one correct email** (AC1, AC3)
- Precondition: Real payment service with stub `EmailService`. Synthetic success payment.
- Action: submit the payment through the service's public entry point.
- Expected: payment record is `SUCCESS`. Stub has 1 call, to the registered address, with a body satisfying U5's checks.
- Seam: payment service to processor to email adapter.

**I2: failed payment end-to-end sends nothing and audits** (AC2)
- Precondition: Real payment service with stub. Synthetic payment set to fail.
- Action: submit the payment.
- Expected: payment record is `FAILED`. Stub has 0 calls. Audit log has the `FAILED` entry for that reference.

**I3: email outage leaves payment successful, logged and queued** (AC4)
- Precondition: Stub rejecting every call.
- Action: submit a synthetic success payment.
- Expected: payment record is `SUCCESS`. Failure is logged with the reference. Retry queue contains the reference.
- Seam: email adapter failure must not propagate to payment status.

**I4: a hung email send does not block payment completion** (architecture constraint)
- Precondition: Stub whose `send` returns a promise that never resolves.
- Action: submit a synthetic success payment, with a 200 ms timeout around the call.
- Expected: the payment call resolves within 200 ms with status `SUCCESS`.
- Seam: payment completion must not await email delivery.

### Gap table

No gaps. All ACs can be tested with the stub. No test data is missing. No layout-dependent behaviour.

### Expected state before implementation
All 11 tests must fail now. Each fails because the processor, adapter and retry modules do not exist yet. If any test passes before implementation, it is testing the wrong thing and must be reported.

---

## Output 2: AC verification script

Save to: `artefacts/payment-notification-system/verification-scripts/payment-confirmation-email-verification.md`

**Purpose:** Pre-code sign-off, post-merge smoke test and delivery review.

### Setup
1. Open the project in a terminal at the repository root.
2. Run `npm test`. Use the output to check the test names listed in the Plan (U1 to U7, I1 to I4).
3. No real emails are sent. The email service is a stub during tests.

### Scenario 1: Successful payment sends a confirmation email (AC1)
1. Run `npm test` and find the tests U1 and I1.
2. **Expected:** The tests check that one confirmation email goes to the customer's registered address. Pass means that email is sent.
3. Find U2. **Expected:** The test checks that the email goes out within 30 seconds of the payment completing.

### Scenario 2: Failed payment sends no email (AC2)
1. Find U3, U4 and I2.
2. **Expected:** No email is sent for failed payments. The audit log records the failure with the transaction reference.
3. **Negative check:** If a failed payment produces an email, the test must fail.

### Scenario 3: Confirmation email contains the right details (AC3)
1. Find U5 and I1.
2. **Expected:** The email body contains the transaction reference, the amount, the merchant name, and the date and time of the transaction.
3. **Open question for the domain expert:** Confirm the exact display format for amount (for example `10.50 NZD`) and date/time (for example `10 Mar 2026, 09:15 UTC`). The brief does not specify these, and the test asserts only the presence of the values.

### Scenario 4: Email outage does not fail the payment (AC4)
1. Find U6, U7 and I3.
2. **Expected:** The payment still shows as successful. The email failure is logged with the transaction reference. The email is queued and sent on retry.
3. **Open question for the domain expert:** How many retries, and with what wait between them? The brief does not say, so no test asserts it.

### Edge case: Slow email service does not hold up payment (architecture constraint)
1. Find I4.
2. **Expected:** The payment completes within 200 ms even when the email service never responds.

### Open questions for sign-off
1. Amount and date/time display format (Scenario 3).
2. Retry count and backoff (Scenario 4).
3. Full list of non-success payment statuses (U4).
4. What happens if a customer has no registered email address. The brief does not cover this, and no test is written for it yet.

---

## Pipeline state and capture log

I could not update `.github/pipeline-state.json` or append to `.github/pipeline-timings.jsonl` because this run has no file access. These updates are still needed. Values to apply for story `PAY-3.1`:
- `stage: "test-plan"`, `updatedAt` as the current time
- `testPlan: { status: "written", totalTests: 11, passing: 0, artefact: "artefacts/payment-notification-system/test-plans/payment-confirmation-email-test-plan.md" }`
- `acTotal: 4`, `acVerified: 0`, `health: "green"`
- `hasLayoutDependentGaps: false`, `e2eToolingRequired: false`

Capture-log entry for `workspace/capture-log.md` (source: agent-auto): "PAY-3.1: no untestable ACs. Email service stubbed as injectable adapter. Open: amount/date format, retry policy, non-success status list, missing-email-address behaviour."

**Status:** Test plan and verification script are complete. The pipeline state and timing updates are not done and must be applied manually before the story moves on.