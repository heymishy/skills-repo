# Test plan: PAY-3.1, payment confirmation email

**I had no file access in this run, so nothing has been saved and pipeline state has not been updated.** Both files are below in full, followed by the state changes to apply.

**Entry check: passed.** The story has 4 Given/When/Then ACs, and review run 1 is PASS with 0 HIGH.

| Skill prompt | Option taken |
|---|---|
| Confirm story | Yes |
| Test context | 1: repo standard, plain Node scripts using `assert`, run by `npm test` (taken from your description; I did not read `package.json`) |
| Test data | 6: mixed, synthetic data plus mocked external services, self-contained in each test |
| Browser-layout check | No layout-dependent ACs; Playwright not needed |
| Untestable ACs | None, but two real-world behaviours need manual checks (G1, G2) |

## Resolve before /definition-of-ready

The review recorded no findings, but the story leaves these points open. None prevents writing the tests.

| # | Question | What the tests assume |
|---|---|---|
| Q1 | AC1: does "sent within 30 seconds" mean handed to the email service, or arrived in the inbox? | Handed to the email service |
| Q2 | AC4: how often are retries made, how many, and what happens when they run out? | Only queueing and one successful retry are tested |
| Q3 | AC3: what format and time zone apply to the amount and date? | `NZD 49.95` and `10 March 2026, 14:05 UTC` (my proposal) |
| Q4 | What happens if the customer has no registered email address? | Not tested |
| Q5 | Can the same payment result be processed twice, and must that send only one email? | Not tested |
| Q6 | NFRs are "None", but may logs contain customer email addresses, and must queued emails survive a restart? | Not tested |

Q2 matters most: without a retry limit, the coding agent will have to invent one.

---

## Output 1: Technical test plan

**Save to:** `artefacts/2026-03-01-payment-notification-system/test-plans/pay-3.1-payment-confirmation-email-test-plan.md`

*The slug is assumed. `templates/test-plan.md` was not available, so check the layout against it.*

### Test context

- **Runner:** `npm test` (`node scripts/run-all-tests.js`)
- **Style:** plain Node scripts using `assert`
- **Suggested files:** `tests/unit/payment-confirmation-email.test.js` and `tests/integration/payment-confirmation-email.test.js`. Match existing repo conventions and confirm that `run-all-tests.js` picks them up.

### Test data strategy

| Item | Approach |
|---|---|
| Source | Synthetic, created in each test's setup |
| External services | `EmailService` and payment gateway replaced with test doubles; no real email sent |
| PCI / sensitivity | No card data, PII or real customer data; use `example.com` addresses only |
| Owner | Self-contained |
| Data gaps | None |

**Standard payment (`TXN-TEST-0001`)**

| Field | Value |
|---|---|
| Customer email | `[redacted-email]` |
| Amount | 49.95 NZD |
| Merchant | `Test Merchant Ltd` |
| Completed at | `2026-03-10T14:05:00Z` |

**Second payment (`TXN-TEST-0002`)**

| Field | Value |
|---|---|
| Customer email | `[redacted-email]` |
| Amount | 120.50 NZD |
| Merchant | `Second Merchant Ltd` |
| Completed at | `2026-03-11T09:30:00Z` |

### Required test seams

The payment service needs injectable versions of `EmailService`, the audit log, the delivery failure log, the retry queue and the clock. Only `EmailService` is specified in the story. The names used below describe roles, not required identifiers.

### AC coverage

| AC | Unit | Integration | Manual | Gap |
|---|---|---|---|---|
| AC1: email sent within 30 seconds | U1, U2 | I1 | Scenarios 1, 5 | G1 |
| AC2: no email on failure, audit entry | U3, U4, U5 | I2 | Scenario 2 | None |
| AC3: email contents | U6, U7, U8 | I1 | Scenario 3 | None |
| AC4: outage handling | U9–U13 | I3 | Scenarios 4, 6 | G2 |

### Unit tests

**U1: sends one confirmation to the registered address when payment succeeds** (AC1)
- **Precondition:** email double accepts messages.
- **Action:** process standard payment as successful.
- **Expected:** exactly one send, addressed to `[redacted-email]`.
- **Edge case:** no

**U2: hands off the email within 30 seconds of completion** (AC1)
- **Precondition:** fake clock set to `2026-03-10T14:05:00Z`; email double records the clock time of each send.
- **Action:** process the successful payment, then advance the clock by 30,000 ms.
- **Expected:** one send recorded, no more than 30,000 ms after completion.
- **Edge case:** yes, time boundary

**U3: sends no email when payment is declined** (AC2)
- **Precondition:** email double accepts messages.
- **Action:** process `TXN-TEST-0001` as declined, then `TXN-TEST-0002` as successful, using the same service instance.
- **Expected:** exactly one send, for `TXN-TEST-0002`; none for `TXN-TEST-0001`.
- **Edge case:** no

**U4: sends no email when payment fails through a gateway error** (AC2)
- **Precondition:** gateway double returns an error for `TXN-TEST-0001` and success for `TXN-TEST-0002`.
- **Action:** process both payments.
- **Expected:** exactly one send, for `TXN-TEST-0002`.
- **Edge case:** yes, technical failure rather than decline

**U5: records failed payment in audit log** (AC2)
- **Precondition:** empty audit log double.
- **Action:** process `TXN-TEST-0001` as declined.
- **Expected:** exactly one audit entry, with reference `TXN-TEST-0001` and a failed status.
- **Edge case:** no

**U6: includes all four required details in email body** (AC3)
- **Precondition:** standard payment.
- **Action:** compose the confirmation email.
- **Expected:** body contains `TXN-TEST-0001`, `NZD 49.95`, `Test Merchant Ltd` and `10 March 2026, 14:05 UTC`. Assert each separately so a failure names the missing detail.
- **Edge case:** no

**U7: keeps details separate between consecutive payments** (AC3)
- **Precondition:** both synthetic payments.
- **Action:** compose both emails in sequence.
- **Expected:** the second body contains `TXN-TEST-0002` and `Second Merchant Ltd`, and contains neither `TXN-TEST-0001` nor `Test Merchant Ltd`.
- **Edge case:** yes, data leaking between customers

**U8: preserves trailing zero in payment amount** (AC3)
- **Precondition:** second payment, amount 120.50 NZD.
- **Action:** compose the email.
- **Expected:** body contains `NZD 120.50`.
- **Edge case:** yes, number formatting

**U9: completes payment when email service rejects the send** (AC4)
- **Precondition:** email double rejects with `Service unavailable`.
- **Action:** process standard payment as successful.
- **Expected:** one send attempted; payment result is successful; no error reaches the caller.
- **Edge case:** no

**U10: completes payment without waiting for email service** (AC4, architecture constraint)
- **Precondition:** email double returns a promise that never settles.
- **Action:** process standard payment, with a short test timeout as a guard.
- **Expected:** one send attempted; successful payment result returned while the send is still pending.
- **Edge case:** yes, hanging service

**U11: logs delivery failure with transaction reference** (AC4)
- **Precondition:** email double rejects; empty failure log.
- **Action:** process standard payment and let async work finish.
- **Expected:** exactly one delivery failure entry, containing `TXN-TEST-0001`.
- **Edge case:** no

**U12: queues failed email for retry** (AC4)
- **Precondition:** email double rejects; empty retry queue.
- **Action:** process standard payment and let async work finish.
- **Expected:** exactly one queued item, for `TXN-TEST-0001` and `[redacted-email]`.
- **Edge case:** no

**U13: handles email service throwing immediately** (AC4)
- **Precondition:** email double throws synchronously instead of rejecting.
- **Action:** process standard payment and let async work finish.
- **Expected:** payment successful; one failure log entry and one queued item, both for `TXN-TEST-0001`.
- **Edge case:** yes, synchronous error

### Integration tests

**I1: successful payment passes a complete email to the email adapter** (AC1, AC3)
- **Seam:** payment service → email composer → `EmailService`
- **Precondition:** real payment service and composer; gateway and email doubles.
- **Action:** process standard payment through the service entry point.
- **Expected:** within 30 seconds, the adapter receives one message to `[redacted-email]` whose body contains all four U6 values.

**I2: failed payment reaches the audit log and not the email adapter** (AC2)
- **Seam:** payment service → audit log
- **Precondition:** real audit log component with isolated test storage; gateway double declines `TXN-TEST-0001` and approves `TXN-TEST-0002`.
- **Action:** process both payments, then read the audit log.
- **Expected:** stored log has one failed entry for `TXN-TEST-0001`; adapter receives only the `TXN-TEST-0002` email.

**I3: queued email is sent after the service recovers** (AC4, architecture constraint)
- **Seam:** payment service → retry queue → retry processor → `EmailService`
- **Precondition:** real queue and retry processor with isolated storage; email double fails once, then accepts.
- **Action:** process standard payment, confirm one item is queued, then trigger the retry processor.
- **Expected:** payment successful; one failure logged; one email accepted for `TXN-TEST-0001`; queue empty afterwards.

### NFR tests

**None.** The story states "None for this story", treated as confirmed. The 30-second limit is part of AC1 and is tested there.

### Gap table

| Gap | AC | Type | Why not automated | Handling |
|---|---|---|---|---|
| G1: real inbox arrival and timing | AC1 | External dependency | Test runs must not send real email; SMTP and mailbox delays are outside the test boundary | Scenario 5 |
| G2: recovery from a real outage | AC4 | External dependency | I3 simulates the outage and does not exercise the deployed queue or gateway | Scenario 6 |

There are no `CSS-layout-dependent` gaps.

### TDD check

Run all 16 tests before implementation and confirm that each fails for its intended reason, not because of a setup mistake.

- **U5 may already pass** if failed payments are audited today. If so, record it as a regression test.
- **U3, U4 and I2 include a successful payment** because "no email sent" alone would pass before the feature exists.
- **U9 and U10 assert that a send was attempted** for the same reason.

---

## Output 2: AC verification script

**Save to:** `artefacts/2026-03-01-payment-notification-system/verification-scripts/pay-3.1-payment-confirmation-email-verification.md`

# Payment confirmation email: what to check

**Use this for:** agreeing the behaviour before coding, checking it after release, and demonstrating it.

**Before coding:** read each scenario and ask, "Is this what should happen?" Please also confirm the date and amount formats in Scenario 3.

### Setup

Ask the delivery team for:

1. The test site address and a test customer login. Never use the live site.
2. Access to the inbox registered to that customer.
3. One test payment method that succeeds and one that is declined.
4. Access to the payment audit log and the email failure log.
5. Someone who can switch the test email service off and on, and show you the emails waiting to be resent.

*The story does not give screen or button names. Add the exact names here once known.*

**Before every scenario:** empty the test inbox and check that the email service is on, unless the scenario says otherwise.

### Scenario 1: A successful payment sends an email (AC1)

1. Sign in as the test customer.
2. Pay 49.95 NZD using the payment method that succeeds.
3. Open the test inbox and check the spam folder too.

**You should see:** one confirmation email, sent to the test customer's registered address.

**Something is wrong if:** there is no email, there is more than one, or it went to another address.

☐ Pass ☐ Fail. Notes:

### Scenario 2: A failed payment does not send an email (AC2)

1. Pay 49.95 NZD using the payment method that is declined.
2. Wait one minute, then check the inbox and spam folder.
3. Open the payment audit log and find this payment.

**You should see:** no confirmation email, and an audit log entry showing that this payment failed.

**Something is wrong if:** a confirmation arrives, or the failed payment is missing from the log.

☐ Pass ☐ Fail. Notes:

### Scenario 3: The email has the right details (AC3)

1. Make a successful payment of 120.50 NZD. Write down the transaction reference, merchant name, date and time.
2. Open the confirmation email.
3. Compare it with your notes.

**You should see all four:**

- ☐ The same transaction reference
- ☐ The amount, shown as `NZD 120.50` (proposed format)
- ☐ The same merchant name
- ☐ The payment's date and time, shown like `10 March 2026, 14:05 UTC` (proposed format)

**Something is wrong if:** a detail is missing, blank or different, or the amount appears as `120.5`.

☐ Pass ☐ Fail. Notes:

### Scenario 4: Payment still works when email is down (AC4)

1. Ask your helper to switch the test email service off.
2. Make a successful payment of 49.95 NZD and write down its reference.
3. Open the email failure log and find that reference.
4. Ask your helper to show you the emails waiting to be resent.

**You should see:** the payment succeeds, the failure log includes its reference, and one email for it is waiting to be resent.

**Something is wrong if:** the payment fails or hangs, the reference is not in the log, or no email is waiting.

**Afterwards:** go straight to Scenario 6, leaving the email service off. If you are stopping here, have it switched back on.

☐ Pass ☐ Fail. Notes:

### Scenario 5: The email arrives promptly (manual check G1)

1. Have the inbox open and a timer ready.
2. Make a successful payment and start the timer when the payment is confirmed.
3. Stop the timer when the email arrives.

**You should see:** the email arrives within 30 seconds.

**If it takes longer:** write down the time and compare the email's sent time with the payment time. The team needs to know whether it was sent late or delayed on the way.

☐ Pass ☐ Fail. Time taken:

### Scenario 6: The delayed email arrives after recovery (manual check G2)

**Start from the end of Scenario 4, with one email waiting. Do not empty the waiting list.**

1. Ask your helper to switch the email service on and trigger a resend.
2. Check the inbox.
3. Ask your helper to show you the waiting emails again.

**You should see:** one confirmation email with the reference from Scenario 4, and that email no longer waiting.

**Something is wrong if:** no email arrives, two arrive, or it is still waiting.

☐ Pass ☐ Fail. Notes:

### Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Before coding | | | |
| After release | | | |

---

## Pipeline updates to apply

**`.github/pipeline-state.json`, story PAY-3.1.** Set `updatedAt` to the time of writing.

```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 time of write>",
  "testPlan": {
    "status": "written",
    "totalTests": 16,
    "passing": 0,
    "artefact": "artefacts/2026-03-01-payment-notification-system/test-plans/pay-3.1-payment-confirmation-email-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

**`.github/pipeline-timings.jsonl`:** not recorded, because I had no clock to capture `startedAt`.

**`workspace/capture-log.md`** (source: agent-auto):

> PAY-3.1: AC1 is tested at handoff to the email service. Real inbox timing (G1) and real outage recovery (G2) are manual. Negative tests include a successful payment to prevent false passes. Retry policy is undefined.

---

## Completion summary

**Test plan drafted for Send payment confirmation email after successful transaction. Files and pipeline state still need to be written.**

- **Technical plan:** 13 unit, 3 integration and 0 NFR tests, covering 4 of 4 ACs
- **Gaps:** ⚠️ 2, both covered by manual scenarios
- **Verification script:** 6 scenarios (4 AC, 2 manual gap)
- **Test data:** synthetic and self-contained

**Next step:** have the product owner answer Q1–Q6 and a payments domain expert approve the verification script. Then save the files and run `/definition-of-ready`.