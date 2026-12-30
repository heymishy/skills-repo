# Test plan: Process card payment at checkout (CHK-2.1)

**Nothing has been saved.** I have no file access in this run, so both documents are below for you to save. The pipeline state and timing record have not been updated, and I couldn't read `package.json`.

**Story loaded:** 4 ACs, 1 NFR. The review report wasn't included, so I've assumed PASS as instructed.

### Resolve before coding

1. **AC4: where does the reference come from?** AC1 says the gateway returns it, but in AC4 the gateway hasn't responded. I've assumed the application creates its own reference before sending the request and includes it in that request. If the SDK doesn't support this, AC4 needs rewriting.
2. **Hosted fields or direct card entry?** The story allows both. I've assumed hosted fields, where the gateway's iframe detects the invalid number and the application displays the error. Direct entry needs an extra Luhn test and a PCI scope review.
3. **Test runner is unconfirmed.** The tests are framework-neutral, and `[TEST COMMAND]` must be replaced from the `package.json` scripts.
4. **Screen wording is undefined.** The story gives no exact text for the invalid card or pending messages.

**Not covered by any AC:** declined cards, double submission, and gateway responses arriving after the timeout. I recommend follow-up ACs, particularly for double submission because it risks charging a customer twice.

### Options selected

| Step | Choice |
|---|---|
| Story | Yes, CHK-2.1 |
| Test context | 1: the repo's configured stack |
| Test data | 6: mixed (synthetic data, mocked gateway, sandbox for manual checks) |
| Data ownership | 1: self-contained |
| Browser-layout ACs | None found |
| Untestable ACs | None; two partial gaps have manual scenarios |

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-test-plan.md`

**Story:** CHK-2.1 | **Benefit metric:** BM-CHECKOUT-001 | **Test runner:** unconfirmed

## Test data strategy

| Item | Value | Used for |
|---|---|---|
| Valid test PAN | `4111111111111111` | AC1, AC2, AC4, NFR |
| Luhn-invalid PAN | `4111111111111112` | AC3 |
| CVV | `987` | All payment tests |
| Expiry | `11/39` | All payment tests |
| Gateway reference | `GW-TEST-REF-A` | AC1, AC2 |
| Application reference | `APP-TEST-REF-B` | AC4 |

- **Source:** generated in setup and removed in teardown. Automated tests use a controllable gateway stub and never call the real gateway.
- **PCI constraint:** test card numbers only. Never use real card data, including in fixtures, screenshots or logs.
- **Avoiding false matches:** fix the clock, IDs and amounts so `987` or `11/39` cannot appear by coincidence.
- **Card value scan:** check the PAN with and without spaces or dashes, the CVV, and the expiry as `11/39`, `1139`, `11/2039` and `2039-11`. Also check separate month and year fields.
- **Hosted-fields mode:** the stub holds the card values and gives the application only an opaque token.

⚠️ **TEST DATA GAP:** manual checks need sandbox credentials and a way to simulate a stalled gateway. **Owner:** to be assigned by the delivery lead. **Action:** resolve before /definition-of-ready, or log as RISK-ACCEPT in /decisions. Automated tests are not blocked.

## AC coverage

| AC | Unit | Integration | NFR | Manual | Status |
|---|---|---|---|---|---|
| AC1: successful payment | U1, U2 | I1 | – | S1 | Covered; live SDK is G1 |
| AC2: no card data in database | U3 | I2 | – | S2 | Covered |
| AC3: invalid card number | U4, U5 | I3 | – | S3 | Covered; real iframe is G2 |
| AC4: gateway timeout | U6–U9 | I4 | – | S4 | Covered, subject to the reference assumption |
| NFR-SEC-1 | – | – | N1–N5 | S5 | Covered |

## TDD: confirming the tests fail

All tests should fail now because the payment behaviour doesn't exist.

**U3, U5, I2, I3 and N1–N5 check that something is absent**, so they could pass against an empty implementation. Their setup must import the real module and drive the flow to its stated outcome, raising a setup error if it cannot. Keep this guard in the shared harness, not in NFR test bodies.

## Unit tests

**U1: returns the gateway reference when payment is approved** (AC1)
- **Precondition:** stub approves with `GW-TEST-REF-A`.
- **Action:** submit a valid payment to the payment service.
- **Expected:** one gateway payment request; result is successful with reference `GW-TEST-REF-A`.
- **Edge case:** no

**U2: shows the reference on the confirmation screen** (AC1)
- **Precondition:** payment result is successful with `GW-TEST-REF-A`.
- **Action:** render the checkout result.
- **Expected:** the confirmation screen is shown and contains `GW-TEST-REF-A`.
- **Edge case:** no

**U3: excludes card values from the transaction record** (AC2)
- **Precondition:** approved payment; repository replaced with a capturing stub.
- **Action:** record the transaction.
- **Expected:** the record passed to the repository contains no PAN, CVV or expiry in any field, including nested metadata.
- **Edge case:** no

**U4: shows a card number error when the number is invalid** (AC3)
- **Precondition:** hosted-field stub reports the card number as invalid for `4111111111111112`.
- **Action:** attempt to submit.
- **Expected:** an error is associated with the card number field, not only shown as a general form error. Other valid fields show no error.
- **Edge case:** no

**U5: does not request payment when the card number is invalid** (AC3)
- **Precondition:** as U4.
- **Action:** attempt to submit.
- **Expected:** zero gateway payment requests.
- **Edge case:** yes; repeat using both the button and the Enter key.

**U6: marks payment as pending when 10 seconds pass without a response** (AC4)
- **Precondition:** gateway stub never resolves; fake clock.
- **Action:** submit, then advance the clock to 10,000 ms.
- **Expected:** payment status is pending, not successful or failed.
- **Edge case:** yes, timeout boundary

**U7: completes normally when the gateway responds just before the timeout** (AC4)
- **Precondition:** stub approves at 9,999 ms; fake clock.
- **Action:** submit, then advance the clock to 9,999 ms and then past 10,000 ms.
- **Expected:** payment is successful and never changes to pending.
- **Edge case:** yes, timeout boundary

**U8: shows the processing message when payment is pending** (AC4)
- **Precondition:** payment result is pending.
- **Action:** render the checkout result.
- **Expected:** the message says the payment is being processed and that email confirmation will follow. The success screen is not shown.
- **Edge case:** no

**U9: records the reference sent to the gateway when payment times out** (AC4)
- **Precondition:** reference generator returns `APP-TEST-REF-B`; gateway never resolves.
- **Action:** submit and advance the clock to 10,000 ms.
- **Expected:** the outbound request and the pending record both contain `APP-TEST-REF-B`.
- **Edge case:** yes; depends on the AC4 assumption.

**Conditional, not counted:** if direct card entry is supported, add a Luhn validator test that accepts `4111111111111111` and rejects `4111111111111112`.

## Integration tests

**I1: processes an approved payment through checkout** (AC1)
- **Seam:** checkout → payment service → gateway adapter → database
- **Precondition:** basket has items; stub approves with `GW-TEST-REF-A`.
- **Action:** submit through the checkout entry point.
- **Expected:** the response and the stored transaction both contain `GW-TEST-REF-A`, and the transaction is successful.
- **Edge case:** no

**I2: leaves no card data in the database after success** (AC2)
- **Seam:** payment service → real test database
- **Precondition:** approved payment has completed.
- **Action:** query every table written during the flow, including audit, session and queue tables.
- **Expected:** any card fields are empty or null, and no column contains the PAN, CVV or expiry.
- **Edge case:** no

**I3: sends nothing to the server when the card number is invalid** (AC3)
- **Seam:** checkout form → network
- **Precondition:** hosted-field stub reports an invalid number; network recorder starts before input.
- **Action:** attempt to submit.
- **Expected:** zero payment submissions to the application server, and no recorded application request contains card values, including analytics and error reporting.
- **Edge case:** no

**I4: stores a pending payment when the gateway stalls** (AC4)
- **Seam:** gateway adapter → payment service → database → checkout response
- **Precondition:** gateway accepts the request but never responds; controllable clock.
- **Action:** submit and advance the clock to 10,000 ms.
- **Expected:** exactly one pending transaction with a non-empty reference; checkout returns the pending outcome.
- **Edge case:** yes

## NFR tests: NFR-SEC-1

Each test asserts only the absence of card data, not business outcomes or a particular sanitisation mechanism. None are edge cases except N2–N4, which cover non-success paths.

| Test | Precondition | Action | Only assertion |
|---|---|---|---|
| **N1: omits card data from logs on success** | Gateway approves; all log levels captured | Complete payment | Logs contain no PAN, CVV or expiry |
| **N2: omits card data from logs on timeout** | Gateway stalls; logs captured | Submit and advance to 10,000 ms | Logs contain no PAN, CVV or expiry |
| **N3: omits card data from logs on gateway error** | Gateway error object includes the test card values | Submit payment | Logs, including stack traces, contain no PAN, CVV or expiry |
| **N4: omits card data from the database on timeout** | Gateway stalls; test database | Submit and advance to 10,000 ms | No written row contains PAN, CVV or expiry |
| **N5: keeps card data inside the gateway boundary** | All outbound traffic recorded | Complete payment | No request to a non-gateway destination contains PAN, CVV or expiry |

## Gap table

| Gap | AC | Gap type | Reason | Handling |
|---|---|---|---|---|
| G1: live gateway behaviour | AC1 | External dependency | Stubs cannot prove that the real SDK works | Manual S1 in the sandbox |
| G2: real hosted-field iframe | AC3 | External dependency | Cross-origin iframe is stubbed in automated tests | Manual S3 in the sandbox |

There are no CSS-layout-dependent gaps. An E2E framework isn't required by this story's ACs, though a sandbox browser test would later reduce reliance on S1 and S3.

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-process-card-payment-verification.md`

**Use this for:** agreeing the behaviour before coding, checking it after release, and demonstrating it to stakeholders.

## Setup

1. Ask a developer for the **test site** address. Never use the live site or a real card.
2. Confirm that the site is connected to the payment provider's test system.
3. For Scenarios 2 and 5, have a developer available to show you saved records and activity logs.
4. For Scenario 4, ask the developer how to turn on the "payment provider not responding" test setting.
5. Use these details unless told otherwise:

| Field | Enter |
|---|---|
| Card number | `4111 1111 1111 1111` |
| Expiry | `11/39` |
| Security code | `987` |

**Developer pre-check:** run `[TEST COMMAND]`. Replace this with the command confirmed in `package.json`. If the site must be started locally, add the confirmed start and settings-loading commands here.

**Reset before every scenario:** open a new private browser window, add one item to the basket and go to checkout.

*Button names and messages below describe the intended meaning. Replace them with the exact on-screen wording once agreed.*

## Scenario 1: A valid card payment succeeds (AC1, G1)

1. Type the test card details.
2. Click the button that confirms payment.

**You should see:**
- [ ] A payment confirmation screen, without having left the application
- [ ] A transaction reference on that screen
- [ ] The same reference in the payment provider's test account (ask the developer to show you)

**Something is wrong if:** the reference is blank, or no matching payment exists in the test account.

Write down the reference: ____________________

## Scenario 2: Card details are not saved (AC2)

1. Complete Scenario 1.
2. Ask the developer to show you everything saved for that reference.

**You should see:**
- [ ] A saved payment with your reference
- [ ] No card number `4111111111111111`
- [ ] No security code `987`
- [ ] No expiry date `11/39`, including as a separate month and year

**Something is wrong if:** any of these details appear, even in a notes or history section.

## Scenario 3: An invalid card number is rejected (AC3, G2)

1. Type `4111 1111 1111 1112` as the card number. The last digit is different.
2. Type the usual expiry and security code.
3. Click the button that confirms payment.

**You should see:**
- [ ] An error at the card number box saying that the number is invalid
- [ ] No confirmation or "being processed" screen
- [ ] No new payment in the payment provider's test account
- [ ] No payment details sent to our own system (ask the developer to show you the browser's record of what was sent)

**Something is wrong if:** you only see a general error that doesn't identify the card number.

## Scenario 4: The payment provider does not respond (AC4)

1. Ask the developer to turn on the "not responding" setting.
2. Type the valid test card details.
3. Click the button that confirms payment and wait at least 10 seconds.

**You should see:**
- [ ] A message saying that the payment is being processed
- [ ] The message also says that you will receive confirmation by email
- [ ] No message saying that the payment succeeded or failed
- [ ] One saved payment marked as pending, with a reference (ask the developer to show you)

**Something is wrong if:** the page waits forever, or the saved payment has no reference.

**Reset:** ask the developer to turn the setting off.

## Scenario 5: Card details do not appear in activity logs (NFR-SEC-1)

1. Complete Scenarios 1 and 4.
2. Ask the developer to search the activity logs for those payments.

**You should see:**
- [ ] No card number, with or without spaces
- [ ] No security code recorded for either payment
- [ ] No card expiry date recorded for either payment

**Note:** `987` could appear by chance inside an unrelated number. Ask the developer to explain any match.

## Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Before coding: this is the right behaviour | | | |
| After release: the system behaves this way | | | |
| Delivery review | | | |

---

## Completion summary

**Test plan drafted for Process card payment at checkout; not yet saved.**

- **Automated:** 9 unit | 4 integration | 5 NFR tests | 4 of 4 ACs covered
- **Manual:** 5 scenarios, including 2 that cover the external dependency gaps
- **Test data:** ready for automated tests; ⚠️ sandbox access and the stalled-gateway setting are outstanding

**Pipeline state not updated.** After saving the files, merge these fields into the story's entry in `.github/pipeline-state.json` and set `updatedAt` to the time of the update:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 18,
    "passing": 0,
    "artefact": "artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The timing record and `workspace/capture-log.md` entry are also outstanding. The capture log should record the AC4 reference assumption, the hosted-fields assumption, and gaps G1 and G2.

**Recommended next step:** settle the AC4 reference and card entry mode, then have a payments domain expert review the verification script. I recommend holding /definition-of-ready until both are done.