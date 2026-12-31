# Test plan: CHK-2.1, Process card payment at checkout

**Draft, not saved.** I have no file access in this session, so both outputs are inline below. Nothing has been written to `artefacts/` or `pipeline-state.json`.

| Entry check | Status |
|---|---|
| Story with at least 3 Given/When/Then ACs | ✅ 4 ACs (supplied inline) |
| Review PASS, no unresolved HIGH findings | ⚠️ **Not verified:** no report supplied. Confirm before `/definition-of-ready` |
| Test runner from `package.json` | ⚠️ **Not verified:** shown as `[TEST COMMAND]` |
| Output templates | ⚠️ Not readable: structure follows the skill description |

### Story questions to resolve before coding

1. **AC4: which reference is recorded?** If the gateway never responds, it hasn't returned a reference. I assume the application generates one before sending the request.
2. **AC3: who performs the Luhn check?** With hosted fields, the application's JavaScript never sees the card number, so the gateway's field must report it as invalid. The tests assert the outcome, not who does the check.
3. **Missing behaviour:** no AC covers declined cards, non-timeout gateway errors, or a gateway response arriving after the payment is marked pending. The last two risk duplicate charges or stuck payments. I have not invented tests for these.

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/test-plans/CHK-2.1-test-plan.md`

## Test data strategy

**Source:** Mixed: synthetic data, a mocked gateway, and the gateway sandbox for one contract test.
**PCI:** Sandbox test cards only. Never use real card data, including in manual checks.
**Ownership:** Tests create and remove their own data. The sandbox credentials owner is to be confirmed.

| Item | Value | Used for |
|---|---|---|
| Valid card number | `4111111111111111` | AC1, AC2, AC4, NFR |
| Invalid card number | `4111111111111112` (fails Luhn) | AC3 |
| Expiry | `11/34` | All |
| CVV | `973` | All |
| Basket | One item, $25.00 | All |
| Gateway success | Stub returns `GW-TEST-0001` | AC1, AC2 |
| Gateway timeout | Stub never resolves; fake clock | AC4 |

**Card-data matching rules**
- **PAN:** search for the full number, with and without spaces or hyphens.
- **Expiry:** search for `11/34`, `11/2034`, `1134` and `2034-11`, plus separate month and year card fields.
- **CVV:** match complete values, not substrings, because `973` could occur inside an unrelated ID.
- Use fixed IDs and timestamps that don't contain these values.

> ⚠️ **TEST DATA GAP:** Sandbox credentials and a way to trigger a sandbox timeout are unconfirmed. **Owner:** to be assigned. **Action:** resolve or log in `/decisions` before `/definition-of-ready`. This blocks I6 and manual Scenario 4, not the stubbed tests.

## AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1 | U1, U2 | I1, I6 | Scenario 1 | Covered |
| AC2 | U3 | I2 | Scenario 2 | Covered |
| AC3 | U4, U5, U6 | I3 | Scenario 3 | Covered; hosted-field gap |
| AC4 | U7, U8, U9 | I4, I5 | Scenario 4 | Covered; reference assumption |

**Browser-layout scan:** No AC depends on CSS layout or rendered position. Hosted iframes are a separate, external-dependency gap.

## Unit tests

| ID | Test name | AC | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | Returns gateway reference when payment is approved | AC1 | Gateway stub approves with `GW-TEST-0001` | Process a $25.00 payment | Result is successful with reference `GW-TEST-0001` | No |
| U2 | Shows reference on confirmation screen | AC1 | Successful result with `GW-TEST-0001` | Render confirmation screen | Payment confirmation and `GW-TEST-0001` are visible | No |
| U3 | Excludes card data from transaction record | AC2 | Approved payment using test card | Capture the record passed to the data store | Record exists and contains no PAN, CVV or expiry | No |
| U4 | Shows card number error when number fails Luhn | AC3 | Card field contains, or its SDK stub reports, an invalid number | Submit form | Error is associated with the card number field and identifies it as invalid | No |
| U5 | Blocks submission when card number is invalid | AC3 | Same as U4 | Submit form | Payment submission handler is called 0 times | No |
| U6 | Accepts card number that passes Luhn | AC3 | Valid card number state | Submit form | No card number error; submission handler is called once | Yes |
| U7 | Returns pending when gateway is silent for 10 seconds | AC4 | Gateway stub never resolves; fake clock | Advance 10,000 ms | Result status is pending | No |
| U8 | Does not return pending when gateway responds before limit | AC4 | Stub approves at 9,999 ms; fake clock | Advance 9,999 ms | Result is successful, not pending | Yes |
| U9 | Explains pending payment to customer | AC4 | Pending result | Render outcome screen | Message says the payment is being processed and email confirmation will follow | No |

## Integration tests

| ID | Seam | AC | Precondition | Action | Expected result |
|---|---|---|---|---|---|
| I1 | Checkout → payment service → gateway adapter → confirmation | AC1 | Basket has one item; gateway stub approves | Confirm payment | Gateway receives one $25.00 request; confirmation shows `GW-TEST-0001` |
| I2 | Payment service → database | AC2 | Empty test database; gateway stub approves | Complete payment, then query all application tables | Transaction exists; any card fields are empty or null; no PAN, CVV or expiry in any column, including JSON and text |
| I3 | Checkout form → network | AC3 | Network recorder active; invalid card | Submit form | Card number error shown; 0 payment requests to the gateway; 0 requests to the application server containing card data |
| I4 | Gateway timeout → database | AC4 | Gateway stub never responds; fake clock | Submit and advance 10,000 ms | One transaction is stored as pending with a non-empty reference that can be used to look it up |
| I5 | Gateway timeout → customer response | AC4 | Same as I4 | Submit and advance 10,000 ms | Customer sees the processing and email message, not the success confirmation |
| I6 | Gateway adapter → real sandbox | AC1 | Sandbox credentials available | Submit the Visa test card through the supported SDK flow | Sandbox approves and returns a non-empty reference |

Run I6 separately from the main CI suite so sandbox outages don't block unrelated changes.

## NFR tests

Run each test for **successful payment**, **gateway timeout**, and **invalid card** paths.

| ID | Test name | Precondition | Action | Only assertion |
|---|---|---|---|---|
| N1 | Card data is absent from application logs | Capture all log levels, including errors and structured metadata | Run payment path | Captured output contains no PAN, CVV or expiry |
| N2 | Card data is never persisted | Capture all database writes, including temporary ones | Run payment path | No write contains PAN, CVV or expiry |
| N3 | Card data does not leave the gateway boundary | Capture outbound requests, including analytics and error reporting | Run payment path | No request to a non-gateway destination contains PAN, CVV or expiry |

These tests do not assert payment outcomes or any particular sanitisation, encryption or tokenisation mechanism.

## TDD check

All tests should fail before implementation. Two groups need care:

- **U5, N1, N2 and N3 could falsely pass** because nothing happens yet. Their setup must call the real payment entry point and error if it is missing. Do not catch that error.
- **The capture tools need their own check.** In a separate harness test, send a known dummy value through each recorder and confirm it is detected.

## Gap table

| Gap | AC | Type | Handling |
|---|---|---|---|
| Real hosted-field iframe behaviour can't be verified in a simulated DOM | AC1, AC3 | External dependency | I6 and Scenarios 1 and 3; consider a browser E2E test |
| Source of reference after timeout is undefined | AC4 | Ambiguous AC | Confirm the assumption or amend AC4 |
| Sandbox timeout trigger is unconfirmed | AC4 | Test data | Stubbed in I4 and I5; needed for Scenario 4 |
| Email delivery is promised but not specified as an outcome | AC4 | Scope | Message tested only; confirm which story covers delivery |

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/verification-scripts/CHK-2.1-verification.md`

**Use for:** pre-code sign-off, post-merge smoke testing and delivery review. Before coding, read each scenario and confirm it describes the right behaviour.

## Setup

1. Open the **test** version of the shop. Never use the live shop or a real card.
2. Ask the development team to confirm that test payments are switched on.
3. Have a developer available for Scenarios 2 and 4.
4. Before each scenario, open a new private browser window and add one item to the basket.

**Automated checks (developer):** run `[TEST COMMAND]`, to be replaced once `package.json` has been checked.

*Button names and exact messages aren't defined in the story. Replace the bracketed labels when the wording is agreed.*

### Scenario 1: A valid card payment succeeds (AC1)

1. Open the basket and click **[Checkout]**.
2. Type card number `4111 1111 1111 1111`, expiry `11/34` and security code `973`.
3. Click **[Pay]**.

**Expected:** A payment confirmation screen appears within the shop and shows a transaction reference. Write it down for Scenario 2.
**Something is wrong if:** the reference is blank, or you see an error or a "being processed" message.

☐ Pass ☐ Fail

### Scenario 2: Card details are not kept (AC2)

1. Give the developer the reference from Scenario 1.
2. Ask them to show you the saved payment record.
3. Ask them to search all of the shop's saved data for the card number, expiry date and security code you used.

**Expected:** The payment record is there, but none of those three card details are saved anywhere.
**Something is wrong if:** any of them appears, or the payment record can't be found.

☐ Pass ☐ Fail

### Scenario 3: A mistyped card number is caught (AC3)

1. Open the basket and click **[Checkout]**.
2. Type card number `4111 1111 1111 1112`, expiry `11/34` and security code `973`.
3. Click **[Pay]**.

**Expected:** You stay on the payment form. A message beside the card number says that the number is invalid: **"[agreed error message]"**. No confirmation appears.
**Also check:** ask the developer to confirm that no payment attempt appears in the payment provider's test account.
**Something is wrong if:** only a general error appears, the wrong field is marked, or a payment attempt was made.

☐ Pass ☐ Fail

### Scenario 4: The payment provider takes too long (AC4)

1. Ask the developer to make the test payment provider stop responding.
2. Open the basket and click **[Checkout]**.
3. Enter the card details from Scenario 1 and click **[Pay]**.
4. Wait a little over 10 seconds.
5. Ask the developer to show you the saved payment record.

**Expected:** A message explains that the payment is being processed and that you will receive email confirmation: **"[agreed pending message]"**. The saved record is marked as pending and has a transaction reference.
**Something is wrong if:** the page keeps waiting, says the payment succeeded or failed, or the record has no reference.
**Reset:** ask the developer to restore the test payment provider.

☐ Pass ☐ Fail

### Scenario 5: Card details stay private (NFR-SEC-1)

1. After Scenarios 1, 3 and 4, ask the developer to search the shop's activity records for the card numbers, expiry date and security code used.
2. Ask them to show you the check of information sent to outside services.

**Expected:** No card details appear in the activity records or in anything sent to a service other than the payment provider.
**Something is wrong if:** any card detail appears, even in an error report.

☐ Pass ☐ Fail

**Reviewed by:** ____________ **Date:** ____________ **Result:** ☐ Approved ☐ Changes needed

---

## Completion summary

**Test plan drafted:** 9 unit | 6 integration | 3 NFR | 4 of 4 ACs covered
**Verification script drafted:** 5 scenarios
**Test data:** ⚠️ Sandbox access and timeout trigger unconfirmed

**Pipeline state: not updated.** Once the files are saved and the review PASS is confirmed, apply these fields to the story. No timing record was written either, as I have no captured start time.

```json
{
  "stage": "test-plan",
  "updatedAt": "[time of save, ISO 8601]",
  "testPlan": {
    "status": "written",
    "totalTests": 18,
    "passing": 0,
    "artefact": "artefacts/2026-04-05-checkout-payment-flow/test-plans/CHK-2.1-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

**To finalise this, please send:**
1. The review result for CHK-2.1.
2. The `scripts` block from `package.json`.
3. Confirmation that the application generates the AC4 reference before contacting the gateway, or the correct behaviour if not.

Then have a payments domain expert approve the verification script before you run `/definition-of-ready`.