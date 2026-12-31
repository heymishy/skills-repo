# Test plan: PAY-3.1, Send payment confirmation email after successful transaction

**Not saved:** I have no file access in this run, so both artefacts are inline below and the pipeline state is not updated. `package.json` was also unreadable, so **the test runner is unconfirmed**. I have left a marked placeholder rather than guess it.

**Entry check:** 4 ACs in Given/When/Then format ✅. The review report was not included, so I assumed it exists and passed, as instructed.

| Step | Option taken |
|---|---|
| 1. Story | Yes, PAY-3.1 |
| 2. Test context | 1: the repo's configured stack |
| 3. Test data | 6: mixed (synthetic data, mocked email service), self-contained in setup/teardown |
| 3a. Browser layout | No AC triggered. AC3 checks email content, not visual position |
| 4. Untestable ACs | None fully untestable. AC1 and AC3 each have a real-delivery gap, covered manually |

### Resolve before /definition-of-ready

1. **Missing registered email:** no AC says what happens when a customer has no address, or an invalid one.
2. **Retry policy:** AC4 gives no interval, maximum attempts, or final-failure behaviour.
3. **AC1 and AC4 overlap:** a retried email may miss the 30-second limit. I assumed the limit applies only when the email service is available.
4. **"Sent" is ambiguous:** I read AC1 as handed to the email service within 30 seconds, not arrived in the inbox.
5. **Formats:** AC3 does not define the currency format, date format or timezone.
6. **NFRs:** the story says "None", but AC1 contains a performance threshold (tested under AC1). Confirm that there are also no requirements for keeping customer email addresses out of logs.

---

## Output 1: Technical test plan

**Save to:** `artefacts/2026-03-01-payment-notification-system/test-plans/PAY-3.1-test-plan.md`
*(Path assumes the discovery reference is the feature slug. `templates/test-plan.md` was not available, so check the headings against it.)*

**Story:** PAY-3.1 | **Benefit metric:** BM-PAY-001 | **Status:** written, 0 of 17 passing
**Test runner:** `[CONFIRM: "test" script in package.json]`

### Test data strategy

| Item | Decision |
|---|---|
| Source | Synthetic, generated in setup and cleared in teardown |
| External services | `EmailService` test double; no real SMTP calls |
| Owner | Self-contained in the test suite |
| PCI/sensitivity | No PII or real customer data. Fixtures must not contain PANs, CVVs or account numbers |
| Data gaps | None for automated tests. Manual scenarios need a test inbox |

**Standard fixture**

| Field | Value |
|---|---|
| Reference | `TXN-TEST-0001` |
| Amount | 49.95 NZD |
| Merchant | `Test Merchant Ltd` |
| Customer email | `[redacted-email]` |
| Completed at | `2026-03-10T14:30:00Z` |

**Test doubles required**

- `EmailService`: records calls and can succeed, reject, or stay pending
- Controllable clock/scheduler
- In-memory audit log, application log and retry queue

Apart from `EmailService`, component names here are descriptive. Map them to the repo's actual names.

### AC coverage

| AC | Unit | Integration | Manual | Gap |
|---|---|---|---|---|
| AC1: email within 30 seconds | U1, U2 | I1 | S1 | G1 |
| AC2: no email on failure, audit recorded | U3, U4 | I2 | S2 | None |
| AC3: email content | U5–U9 | I1 | S3 | G1 |
| AC4: email service unavailable | U10–U12 | I3, I4, I5 | S4, S5 | G2 |

### Unit tests

| ID | Test name | AC | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | Sends one confirmation to the registered address when payment succeeds | AC1 | Email double succeeds | Process successful result | One send call, recipient exactly `[redacted-email]` | No |
| U2 | Dispatches within 30 seconds of completion | AC1 | Clock fixed at completion time | Process result, advance clock to 30,000 ms | Send recorded at ≤ 30,000 ms after completion | Yes |
| U3 | Sends only for the successful payment when one succeeds and one fails | AC2 | `TXN-TEST-0001` succeeds, `TXN-TEST-0002` fails | Process both | One send in total, for `TXN-TEST-0001`; none for `TXN-TEST-0002` | No |
| U4 | Records failure in audit log when payment fails | AC2 | Empty audit log | Process failed `TXN-TEST-0002` | One failure entry identifying `TXN-TEST-0002` | No |
| U5 | Includes transaction reference in body | AC3 | Standard fixture | Compose email | Body contains `TXN-TEST-0001` | No |
| U6 | Includes payment amount in body | AC3 | Standard fixture | Compose email | Body contains `49.95` | No |
| U7 | Includes merchant name in body | AC3 | Standard fixture | Compose email | Body contains `Test Merchant Ltd` | No |
| U8 | Includes transaction date and time in body | AC3 | Clock set one hour after completion | Compose email | Body shows the fixture's completion date and time in the agreed format, not the send time | Yes |
| U9 | Preserves special characters in merchant name | AC3 | Merchant is `O'Brien & Sons Café` | Compose email | Name reads exactly `O'Brien & Sons Café` once any HTML is decoded | Yes |
| U10 | Logs delivery failure with reference when send fails | AC4 | Email double rejects | Process successful result | One delivery-failure log entry containing `TXN-TEST-0001` | No |
| U11 | Queues email for retry when send fails | AC4 | Email double rejects, queue empty | Process successful result | One queued item for `TXN-TEST-0001`, addressed to `[redacted-email]` | No |
| U12 | Keeps payment successful when send fails | AC4 | Email double rejects | Process successful result | Send attempted once; payment result is successful; no email error reaches the caller | No |

### Integration tests

| ID | Seam | AC | Precondition | Action | Expected result |
|---|---|---|---|---|---|
| I1 | Payment service → composer → `EmailService` | AC1, AC3 | Email double succeeds | Complete a payment | One message to the registered address containing all four AC3 fields |
| I2 | Payment service → audit log | AC2 | Payment set to fail | Process the payment | Failure entry readable from the audit log; zero send calls |
| I3 | Payment service → `EmailService` → log and queue | AC4 | Email double unavailable | Complete a payment | Stored payment is successful; failure log contains the reference; one retry item exists |
| I4 | Payment service → asynchronous dispatch | AC4, architecture constraint | Email double stays pending | Complete a payment | Send is started and the payment returns successful while send is still pending |
| I5 | Retry queue → `EmailService` | AC4, architecture constraint | First send rejects, next succeeds | Complete a payment, then trigger the retry worker | Second attempt succeeds with the same recipient and reference; item is no longer pending |

### NFR tests

**None.** The story states "None for this story". The 30-second limit is an acceptance criterion, covered by U2.

### TDD check

All tests must fail before implementation, for the expected reason rather than a setup error.

- **U3:** a test checking only "no email on failure" would pass today. Pairing it with a successful payment makes it fail first.
- **U12 and I4:** "payment succeeds" may already be true, so both also require a send attempt.
- **U4:** may already pass if failed payments are audited today. If so, record it as a regression test, not new behaviour.
- **I2:** may also already pass, for the same reason.

### Gap table

| ID | AC | Gap | Type | Handling |
|---|---|---|---|---|
| G1 | AC1, AC3 | A test double cannot prove real SMTP hand-off, delivery, or how the received email reads | External dependency | Manual S1 and S3 |
| G2 | AC4 | Retry timing, attempt limit and final failure are undefined; I5 proves only that a retry can succeed | Requirement gap | Manual S5; define the policy before /definition-of-ready |

There are no CSS-layout-dependent gaps.

---

## Output 2: AC verification script

**Save to:** `artefacts/2026-03-01-payment-notification-system/verification-scripts/PAY-3.1-verification.md`

**Use for:** sign-off before coding, smoke test after merge, and delivery review.

### Setup

Use a test environment, never live payments. You need:

- A test customer whose registered email is an inbox you can open
- One test payment method that succeeds and one that fails
- Someone who can show you the payment audit log, delivery failure log and retry list
- Someone who can switch the test email service off and on

The story does not name any screens or buttons. Replace each `[bracketed]` item with the exact on-screen name before using this script.

**Before each scenario:** empty the test inbox, make sure the email service is on, and start a new payment.

### S1: A successful payment sends an email (AC1, G1)

1. Open the test inbox.
2. Make a payment with the method that succeeds by clicking `[Pay button]`.
3. Note the time the payment completes.
4. Watch the inbox, then check the sent time on the email.

**Expected:** One confirmation email arrives at the customer's registered address. Its sent time is no more than 30 seconds after the payment completed.
**Wrong if:** No email arrives, more than one arrives, it goes to another address, or it was sent late.

☐ Pass ☐ Fail  Notes: ____

### S2: A failed payment sends no email (AC2)

1. Make a payment with the method that fails by clicking `[Pay button]`.
2. Watch the inbox for one minute.
3. Ask to see this payment in the audit log.

**Expected:** No confirmation email arrives. The audit log shows that this payment failed.
**Wrong if:** A confirmation email arrives, or the failure is missing from the log.

☐ Pass ☐ Fail  Notes: ____

### S3: The email has the right details (AC3, G1)

1. Make a successful payment of 49.95 to `Test Merchant Ltd`.
2. Write down the reference number, date and time shown for the payment.
3. Open the confirmation email and compare it with your notes.

**Expected:** The email shows all four details:

- ☐ The same transaction reference number
- ☐ The amount, 49.95
- ☐ The merchant name, `Test Merchant Ltd`
- ☐ The date and time of the payment

**Wrong if:** Any detail is missing, different, or replaced by a blank or code-like text.

☐ Pass ☐ Fail  Notes: ____

### S4: Payment still works when email is down (AC4)

1. Ask for the test email service to be switched off.
2. Make a payment with the method that succeeds by clicking `[Pay button]`.
3. Check the payment result on screen.
4. Ask to see the delivery failure log and the retry list.

**Expected:** The payment succeeds. The log shows an email failure with this payment's reference number. The email is on the retry list.
**Wrong if:** The payment fails or hangs, the reference is missing from the log, or the email is not waiting to be retried.

☐ Pass ☐ Fail  Notes: ____

**Reset:** Continue straight to S5, or switch the email service on and clear the retry list.

### S5: The waiting email is sent once email is back (AC4, G2)

1. Start with the email service off and the S4 email on the retry list.
2. Ask for the email service to be switched on.
3. Ask for the retry to be started now.
4. Check the inbox and the retry list.

**Expected:** One confirmation email arrives with the S4 payment's reference number. It is no longer waiting on the retry list.
**Wrong if:** No email arrives, duplicates arrive, or it stays on the list after being sent.

☐ Pass ☐ Fail  Notes: ____

**Reset:** Leave the email service on and empty the inbox.

### Questions for the domain expert

1. What should happen if the customer has no valid email address?
2. How often should a failed email be retried, and when should we stop?
3. How should the amount, date and time appear, and in which timezone?
4. Is it acceptable for an email to arrive after 30 seconds if the email service was down?

**Reviewed by:** ____ **Date:** ____ ☐ Behaviour is correct ☐ Changes needed

---

## Completion

**Test plan drafted for PAY-3.1:** 12 unit, 5 integration and 0 NFR tests, with 4 of 4 ACs covered. The verification script has 5 scenarios, and 2 gaps are covered manually.

**Pipeline state: not updated ⚠️** After saving both files, apply these fields to the story in `.github/pipeline-state.json`, and set `updatedAt` to the time of writing:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 17,
    "passing": 0,
    "artefact": "artefacts/2026-03-01-payment-notification-system/test-plans/PAY-3.1-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The timing record and the capture-log entry for G1 and G2 were also not written. I had no clock to capture a real `startedAt`, so I have not supplied one.

**Next steps**

1. Confirm the test runner in `package.json` and replace the placeholder.
2. Have a domain expert review the script and answer its four questions.
3. Update the story with those answers, then run `/definition-of-ready`.