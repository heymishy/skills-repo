# Test plan: CHK-2.1, Process card payment at checkout

I have no file access in this run, so **nothing has been saved, `package.json` has not been read, and pipeline state has not been updated**. Both documents are below in full, ready to save. The templates weren't available either, so the layout follows the skill's own description.

**Resolve before /definition-of-ready:** AC4 requires a transaction reference to be recorded, but AC1 says that reference comes from the gateway. In AC4 the gateway never replied, so that reference can't exist yet (see D1).

## Choices made

| Step | Choice | Reason |
|---|---|---|
| Entry check | Proceed | 4 ACs in Given/When/Then. Review report not included, so assumed PASS as instructed |
| Test context | 1: repo's configured stack | Runner is **unconfirmed**, so no framework is assumed |
| Test data | 6: mixed | Sandbox test card values, synthetic baskets, mocked gateway |
| PCI scope | Yes, constraints apply | The flow handles card fields, although all test values are fake |
| Data ownership | 1: self-contained | Automated tests create their own data. Manual checks need sandbox access |
| Browser-layout scan | None triggered | No AC depends on layout, position or coordinates |
| Untestable ACs | None | Hosted fields leave a partial gap (G1) |

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-test-plan.md`

**Story:** CHK-2.1 | **Metric:** BM-CHECKOUT-001
**Test runner:** `[TO CONFIRM from package.json scripts]`
**Status:** written, 0 of 16 passing

## Test data strategy

| Item | Value or source | Used by |
|---|---|---|
| Valid card number | `4111111111111111` (sandbox test Visa) | AC1, AC2, AC4, NFR |
| Invalid card number | `4111111111111112` (fails Luhn) | AC3, NFR |
| CVV | `737`, or another sandbox-accepted value | All |
| Expiry | `11/39`, or another sandbox-accepted future date | All |
| Basket and customer | Synthetic, created in setup and removed in teardown | All |
| Gateway: approved | Stub returning `TEST-TXN-REF-001` | AC1, AC2, NFR |
| Gateway: silent | Stub that never responds | AC4, NFR |
| Clock | Controllable test clock, no real 10-second waits | AC4, NFR |
| Database | Isolated test database with the real schema | AC2, AC4, NFR |

**PCI constraints**
- Never use real card numbers or production data, even de-identified.
- Failure output must not print captured logs or request bodies in full. Report only the location of a match.

**Card value scan** (shared helper)
- **Card number:** full number, plain and with space or hyphen separators.
- **CVV:** standalone value only, because three digits can occur by chance inside an ID. Use fixed IDs and timestamps that don't contain it.
- **Expiry:** `11/39`, `11/2039`, `1139`, `2039-11`, and separate month/year card fields.

**Test data gap**

> ⚠️ Sandbox credentials, and a way to make the test gateway go silent, are not confirmed as available. This doesn't block automated tests, but it does block manual Scenarios 1, 2, 4 and 5. **Owner:** to be assigned. **Action:** resolve before /definition-of-ready, or log in /decisions as RISK-ACCEPT.

## AC coverage

| AC | Unit | Integration | NFR | Manual | Gap |
|---|---|---|---|---|---|
| AC1: successful payment | U1, U2 | I1 | – | Scenario 1 | G1 |
| AC2: no card data stored | U3 | I2 | – | Scenario 2 | – |
| AC3: invalid card number | U4, U5, U6 | I3 | – | Scenario 3 | G1 |
| AC4: gateway timeout | U7, U8, U9 | I4 | – | Scenario 4 | G2 |
| NFR-SEC-1 | – | – | N1, N2, N3 | Scenario 5 | – |

## TDD notes

All tests should fail now because the payment flow doesn't exist. Two safeguards apply:

- **"Nothing was found" tests can pass for the wrong reason.** For U3, I2 and N1–N3, setup must throw if the flow doesn't reach its expected end state. The harness must also prove, with a harmless marker value, that log, database and network capture works. These are setup checks, not test assertions.
- **No mechanism assertions.** Tests must not check how the SDK tokenises or encrypts, or how logs are sanitised. They check outcomes only.

## Unit tests

**U1: returns the gateway's transaction reference when payment is approved** (AC1)
- **Precondition:** gateway stub approves with `TEST-TXN-REF-001`
- **Action:** submit a payment through the payment service
- **Expected:** result is successful and its reference equals `TEST-TXN-REF-001`
- **Edge case:** no

**U2: shows the transaction reference on the confirmation screen** (AC1)
- **Precondition:** successful result with `TEST-TXN-REF-001`
- **Action:** render the confirmation screen
- **Expected:** payment confirmation and the text `TEST-TXN-REF-001` are visible
- **Edge case:** no

**U3: excludes card data from the transaction record when payment succeeds** (AC2)
- **Precondition:** approved payment, with the persistence layer captured
- **Action:** record the transaction
- **Expected:** the card value scan finds no match in the record passed to persistence
- **Edge case:** no

**U4: shows a card number field error when the number fails the Luhn check** (AC3)
- **Precondition:** card number is `4111111111111112`, other fields valid. With hosted fields, the SDK stub reports the number as invalid
- **Action:** submit the form
- **Expected:** a validation error is associated with the card number field, and no other field shows one
- **Edge case:** no

**U5: sends no payment request when the card number is invalid** (AC3)
- **Precondition:** same as U4, with gateway and application server calls captured
- **Action:** submit the form
- **Expected:** zero gateway payment requests, and no card values in any application server call
- **Edge case:** no

**U6: shows no card number error when the number is valid** (AC3)
- **Precondition:** card number is `4111111111111111`, other fields valid
- **Action:** submit the form
- **Expected:** no error on the card number field
- **Edge case:** yes, catches validation that rejects everything

**U7: marks the payment pending when the gateway exceeds 10 seconds** (AC4)
- **Precondition:** silent gateway stub, test clock
- **Action:** submit a payment, then advance the clock to 10,001 ms
- **Expected:** payment status is pending
- **Edge case:** no

**U8: does not mark the payment pending when the gateway responds just inside the limit** (AC4)
- **Precondition:** stub approves at 9,999 ms
- **Action:** submit a payment, then advance the clock to 9,999 ms
- **Expected:** result is successful, not pending
- **Edge case:** yes, timeout boundary

**U9: shows the processing message when payment is pending** (AC4)
- **Precondition:** pending payment result
- **Action:** render the customer-facing result
- **Expected:** the message says the payment is being processed and that email confirmation will follow. Assert exact wording once agreed (D2)
- **Edge case:** no

## Integration tests

**I1: completes checkout from form to confirmation screen** (AC1)
- **Seam:** checkout form → payment service → gateway adapter → confirmation screen
- **Precondition:** basket has items, gateway stub approves
- **Action:** enter valid card details and confirm
- **Expected:** the gateway stub receives exactly one payment request, and the confirmation screen shows `TEST-TXN-REF-001`

**I2: stores no card data in the database after a successful payment** (AC2)
- **Seam:** payment service → database
- **Precondition:** empty test database, gateway stub approves
- **Action:** complete a payment, then query the stored data
- **Expected:** any card number, CVV or expiry fields are absent or null, and the scan finds no match in any column written by the transaction, including free-text and JSON columns

**I3: stops an invalid card at the form boundary** (AC3)
- **Seam:** checkout form → application server and gateway
- **Precondition:** form connected to a running test server, all requests captured
- **Action:** submit with `4111111111111112`
- **Expected:** the card number field shows an error, zero payment requests reach the gateway, and the application server receives no card values

**I4: saves a pending payment with a reference when the gateway times out** (AC4)
- **Seam:** gateway adapter → payment service → database → customer response
- **Precondition:** silent gateway stub, test clock
- **Action:** submit a payment, then advance the clock to 10,001 ms
- **Expected:** one payment record exists with pending status and a non-empty transaction reference, and the customer receives the pending outcome
- **Note:** once D1 is settled, also assert where the reference came from

## NFR tests

NFR-SEC-1 has three separate prohibitions, so each gets one test. Each runs across three paths: **approved, timed out and invalid card**. They assert only the absence of card data.

**N1: writes no card data to application logs**
- **Action:** run each path with all log levels captured, including error output
- **Expected:** the scan finds no match in the captured logs

**N2: persists no card data to the application database**
- **Action:** run each path, then scan all application tables
- **Expected:** the scan finds no match. This extends AC2, which covers only successful payments

**N3: transmits no card data outside the gateway integration boundary**
- **Action:** run each path with all outbound traffic captured, including analytics and error reporting
- **Expected:** the scan finds no match in requests to any destination outside the boundary
- **Note:** the boundary needs confirming (D3)

## Gap table

| ID | AC | Gap | Type | Handling |
|---|---|---|---|---|
| G1 | AC1, AC3 | Stubs can't prove that the gateway's real hosted fields accept input, report invalid numbers or keep card data isolated | External dependency / real browser | Scenarios 1 and 3 against the sandbox. An automated sandbox browser test is a recommended follow-up |
| G2 | AC4 | A stub can't prove how the real SDK behaves on timeout, such as its own retries or shorter timeout | External dependency | Scenario 4 with a simulated silent gateway. Developer to check SDK timeout and retry settings |

There are no `CSS-layout-dependent` gaps.

## Decisions needed

| ID | Question | Recommendation | Blocks |
|---|---|---|---|
| **D1** | Which reference does AC4 record when the gateway hasn't replied? | Create an application reference before calling the gateway and send it with the request, if the SDK supports that. Update AC4 to say so | **/definition-of-ready** |
| **D2** | What is the exact wording of the card number error and pending message? | Product owner supplies the copy | Exact-text assertions |
| **D3** | Will this story use hosted fields or direct card entry? | Hosted fields. With direct entry, decide whether the application server is inside the gateway boundary | Final scope of N3 |

**Not covered by any AC, so not tested here:**
- The gateway declines the card.
- A late gateway response arrives after the payment is marked pending.
- The customer retries while a payment is pending, risking a double charge.
- The promised confirmation email is actually sent.

I recommend confirming that other stories cover these, particularly the double-charge risk.

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-verification.md`

## Paying by card at checkout

**Use this script to:** agree the behaviour before coding, check it after release to the test site, or walk stakeholders through it.

### Setup

1. Ask the team for the **test site** address. Never use the live site.
2. Confirm that the test site is connected to the payment provider's test system.
3. Use only these made-up card details. **Never enter a real card.**

| | Card number | Expiry | Security code |
|---|---|---|---|
| **Working card** | 4111 1111 1111 1111 | 11/39 | 737 |
| **Mistyped card** | 4111 1111 1111 1112 | 11/39 | 737 |

4. For Scenarios 2 and 5, have a developer with you who can show the stored records and activity logs.
5. For Scenario 4, ask a developer to be ready to make the test payment provider stop responding.

If you are reviewing before coding, read each scenario and ask: "Is this what should happen?"

*Button and field names below are descriptive. Replace them with the exact on-screen labels once the design is final.*

### Scenario 1: A successful payment (AC1)

1. Add any item to your basket and go to checkout.
2. Type the **working card** details.
3. Click the button to confirm payment.

**You should see:**
- A screen confirming your payment.
- A transaction reference on that screen. Write it down for Scenario 2.
- The same reference in the payment provider's test records. Ask the developer to show you.

**Something is wrong if:** you are sent to another website, the reference is missing, or the two references differ.

☐ Pass ☐ Fail  Notes: ________

**Reset:** none. Go straight to Scenario 2.

### Scenario 2: Card details are not kept (AC2)

1. Give the developer the reference from Scenario 1.
2. Ask them to show you everything stored for that payment.
3. Look for the full card number, the expiry date and the security code.

**You should see:** the payment and its reference, but none of those three card details. Any space meant for them is empty.

**Something is wrong if:** any of the three appears anywhere, including in notes or message fields.

☐ Pass ☐ Fail  Notes: ________

**Reset:** start a new basket.

### Scenario 3: A mistyped card number (AC3)

1. Add an item to your basket and go to checkout.
2. Type the **mistyped card** details.
3. Click the button to confirm payment.
4. Ask the developer to check the payment provider's test records.

**You should see:**
- An error beside the card number, saying that the number is not valid.
- No errors beside the expiry date or security code.
- You are still on the checkout page.
- No new payment in the provider's records.

*Exact error wording: ________ (to be agreed)*

**Something is wrong if:** the only error is a general one that doesn't point to the card number, or a payment attempt was recorded.

☐ Pass ☐ Fail  Notes: ________

**Reset:** refresh the page and start a new basket.

### Scenario 4: The payment provider does not respond (AC4)

1. Ask the developer to make the test payment provider stop responding.
2. Add an item to your basket and go to checkout.
3. Type the **working card** details.
4. Click the button to confirm payment **once**, and start counting.
5. After the message appears, ask the developer to show you the stored payment.

**You should see:**
- After about 10 seconds, a message saying that your payment is being processed and you will receive confirmation by email.
- The stored payment marked as pending, with a transaction reference.

*Exact message wording: ________ (to be agreed)*

**Something is wrong if:** the page waits forever, says the payment succeeded or failed, or the stored payment has no reference.

**Question for reviewers before coding:** the provider hasn't replied, so it hasn't given us a reference. Which reference should we record so that finance can match the payment later?

☐ Pass ☐ Fail  Notes: ________

**Reset:** ask the developer to reconnect the test payment provider.

### Scenario 5: Card details do not leak (security requirement)

Run this after Scenarios 1, 3 and 4.

1. Ask the developer to open the activity logs covering those scenarios.
2. Ask them to search for `4111111111111111` and `4111111111111112`.
3. Ask them to search for the expiry date and security code. A stray "737" inside a longer number is not a problem.
4. Ask them to repeat the searches in the stored records for Scenarios 3 and 4.
5. Ask them to show the test results confirming that card details go only to the payment provider.

**You should see:** no card details in the logs or stored records, and a passing result for step 5.

**Something is wrong if:** any card details appear, even in an error message.

☐ Pass ☐ Fail  Notes: ________

### Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Before coding | | | |
| After merge | | | |
| Delivery review | | | |

---

# Completion summary

**Test plan drafted for CHK-2.1:** 9 unit, 4 integration and 3 NFR tests, covering 4 of 4 ACs.
**Verification script:** 5 scenarios. The 2 gaps are covered by Scenarios 1, 3 and 4.
**Test data:** automated tests are self-contained. ⚠️ Sandbox access and timeout simulation are unconfirmed.

**⚠️ Pipeline state not updated.** Apply this to the story's entry in `.github/pipeline-state.json` after saving the files:

```json
{
  "stage": "test-plan",
  "updatedAt": "[time of save, ISO 8601]",
  "testPlan": {
    "status": "written",
    "totalTests": 16,
    "passing": 0,
    "artefact": "artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The timing record and the `workspace/capture-log.md` entry (G1, G2 and D1–D3) were also not written.

**Next steps**
1. Settle D1 and update AC4.
2. Confirm the test runner from `package.json`.
3. Assign an owner for sandbox access and timeout simulation.
4. Have a payments domain expert review the verification script, including D2 and D3.
5. Run /definition-of-ready. **I don't recommend running it until D1 is resolved.**