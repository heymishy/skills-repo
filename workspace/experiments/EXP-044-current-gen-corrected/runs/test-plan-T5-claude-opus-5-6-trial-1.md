# Test plan: CHK-2.1 Process card payment at checkout

**Entry check:** passed (4 ACs in Given/When/Then format, review PASS with 0 HIGH).

**No files were saved because I have no file access in this run.** Both documents are below in full, with the pending state update at the end. I couldn't see the two templates, so check the layout against them. Paths assume the story slug `chk-2.1`.

## Options I chose

| Step | Choice |
|---|---|
| Story | Yes, CHK-2.1 |
| Test context | Option 1: repo setup, `npm test` → `node scripts/run-all-tests.js`, plain Node with `assert`; Playwright in `tests/e2e/` |
| Test data | Option 6: mixed (synthetic, mocked gateway, gateway sandbox cards) |
| PCI constraints | Yes, they apply |
| Data owner | Option 1: self-contained |
| Layout-dependent ACs | None; Playwright is used for hosted fields and network checks, not layout |
| Untestable ACs | None |

## Resolve before /definition-of-ready

1. **AC4: which reference is recorded?** AC1 says the gateway returns the transaction reference, but in AC4 the gateway has not responded, so that reference may not exist. **Assumed:** the application creates its own reference before the request, sends it with the request and records it. I3 depends on this. Confirm that the gateway accepts a merchant reference, then clarify the AC.
2. **AC3: who runs the Luhn check?** With hosted fields, the application's JavaScript cannot see the card number. **Assumed:** hosted fields are used, the gateway's field reports invalidity, and the application displays the error and blocks submission. If the application owns the input instead, add unit tests that reject `4111111111111112` and accept `4111111111111111`.
3. **Behaviour with no AC**, so not tested here:
   - declined cards and gateway errors other than a timeout
   - a late gateway response after the payment is marked pending
   - a customer retrying while a payment is pending, which risks a double charge
   - actually sending the email promised in AC4

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-test-plan.md`

**Story:** CHK-2.1 | **Metric:** BM-CHECKOUT-001 | **Status:** written, 0 of 19 passing

## Test data strategy

| Item | Approach |
|---|---|
| Baskets, orders, customers | Synthetic, created in setup and removed in teardown |
| Gateway (unit, integration, NFR, E3) | Controllable stub: approve, or never respond |
| Gateway (E1, E2) | Provider sandbox |
| Valid card | `4111111111111111` |
| Invalid card (fails Luhn) | `4111111111111112` |
| Other card values | CVV `739`, expiry `11/39`, or the sandbox's required values |
| Database | Isolated test database, reset per test |
| Time | Injected fake clock; no real 10-second waits in unit or integration tests |

**PCI constraints:** use sandbox test cards only. Never use real card data in tests, fixtures, screenshots or traces. Disable Playwright traces and video on card-entry steps, or restrict access to them.

**Data gaps:** none identified. E1 and E2 need sandbox credentials supplied through the environment; their availability is unconfirmed.

### Shared helper: card data scanner

Used by I2 and N1–N4. It looks for:
- the full PAN, with or without spaces or dashes
- the CVV as a standalone value
- the expiry as `11/39`, `1139`, `11/2039`, `2039-11`, or separate month and year fields

Rules:
- **Prove it works:** setup must confirm that the scanner detects a planted value.
- **Avoid empty passes:** with hosted fields the server may never receive card data. The gateway stub must therefore echo the PAN, CVV and expiry in its response, so the tests prove the application discards them.
- **Avoid false matches:** use fixed IDs, amounts and timestamps that do not contain `739` or the expiry strings.
- **Stay mechanism-neutral:** do not assert how data is tokenised, encrypted or sanitised.

## AC coverage

| AC | Unit | Integration | E2E | Manual |
|---|---|---|---|---|
| AC1 Successful payment | U1, U2, U3 | I1 | E1 | Scenario 1 |
| AC2 No card data in database | U4 | I2 | – | Scenario 2 |
| AC3 Invalid card number | U5, U6 | – | E2 | Scenario 3 |
| AC4 Gateway timeout | U7, U8, U9 | I3 | E3 | Scenarios 4, 6 |
| NFR-SEC-1 | N1–N4 (NFR tests) | | | Scenario 5 |

## Unit tests

Module and function names are left to the coding agent.

| ID | Test | AC | Precondition | Action | Expected result | Edge |
|---|---|---|---|---|---|---|
| U1 | Sends one payment request for the order total | AC1 | Order total 49.99; stub approves | Process payment | Gateway called exactly once, with amount 49.99 in the order's currency | No |
| U2 | Returns the gateway's reference on approval | AC1 | Stub returns `TXN-TEST-001` | Process payment | Result is successful with reference `TXN-TEST-001` | No |
| U3 | Builds confirmation content with the reference | AC1 | Successful result, `TXN-TEST-001` | Build confirmation content | Content indicates success and contains `TXN-TEST-001` | No |
| U4 | Excludes echoed card data from the transaction record | AC2 | Gateway response includes PAN, CVV and expiry | Build the record | None of the three values appears in any field, including nested or raw-response fields | Yes |
| U5 | Attaches an invalid-number error to the card number field | AC3 | Card field reports an invalid number | Submit form | Error is keyed to the card number field; no other field has an error | No |
| U6 | Blocks submission when the card number is invalid | AC3 | As U5, with spies on gateway and server calls | Submit form | Zero gateway payment calls and zero server payment calls | No |
| U7 | Marks payment pending after 10 seconds without a response | AC4 | Stub never responds; fake clock | Advance to 10,001 ms | Result status is `pending` | No |
| U8 | Accepts a response just inside the limit | AC4 | Stub approves at 9,999 ms | Advance to 9,999 ms | Result is successful, not `pending` | Yes |
| U9 | Builds pending content with both required statements | AC4 | Pending result | Build customer message | Says the payment is being processed and that email confirmation will follow | No |

Exactly 10,000 ms is not asserted because the AC does not define that instant.

## Integration tests

| ID | Seam | AC | Precondition | Action | Expected result |
|---|---|---|---|---|---|
| I1 | Checkout → payment service → gateway | AC1 | Basket exists; stub returns `TXN-TEST-001` | Submit payment through the checkout entry point | Gateway receives one request; checkout response is successful and contains `TXN-TEST-001` |
| I2 | Payment service → database | AC2 | Stub approves and echoes card values | Complete payment, then scan every application table | A transaction row exists; the scanner finds no PAN, CVV or expiry; any card-named columns are empty or null |
| I3 | Gateway timeout → database → checkout | AC4 | Stub never responds; fake clock | Submit payment, advance to 10,001 ms | Row has status `pending` and a non-empty reference matching the one sent in the gateway request; checkout returns the pending outcome |

## E2E tests (Playwright)

| ID | Test | AC | Precondition | Action | Expected result |
|---|---|---|---|---|---|
| E1 | Shows confirmation after a valid payment | AC1 | Basket has one item; sandbox gateway | Enter valid card and confirm | Confirmation screen shows a non-empty reference matching the sandbox transaction |
| E2 | Shows a card number error and sends nothing | AC3 | Basket has one item; all browser requests recorded | Enter `4111111111111112` with other fields valid, then submit | Error is associated with the card number field; no payment submission goes to the gateway or application server; no request to the application server contains card values |
| E3 | Shows the pending message on timeout | AC4 | Test server uses the never-responding stub | Enter valid card, confirm, wait past 10 seconds | Page says the payment is being processed and email confirmation will follow; success confirmation is not shown |

In E2, the hosted field's own loading or validation traffic to the gateway is allowed. Only a payment submission is a failure. E3 needs a timeout above Playwright's default 5-second assertion timeout.

## NFR tests: NFR-SEC-1

These assert only the absence of card data. Payment outcomes belong to the AC tests.

| ID | Test | Precondition and action | Expected result |
|---|---|---|---|
| N1 | Keeps card data out of application logs | Capture all log levels and error output during success, timeout and invalid-card flows | Scanner finds no PAN, CVV or expiry in any flow |
| N2 | Keeps card data out of the database on timeout | Run the timeout flow and scan every application table | Scanner finds no PAN, CVV or expiry |
| N3 | Keeps card data out of server traffic to non-gateway hosts | Record outbound server requests during success and timeout flows | No URL, header or body sent to a non-gateway host contains card values |
| N4 | Keeps card data out of browser traffic to non-gateway hosts | Playwright: record requests during a valid payment with hosted fields | No URL, header or body sent to a non-gateway host contains card values |

If direct card submission is used instead of hosted fields, define whether the application's payment endpoint is inside the integration boundary before writing N4.

## Gap table

| Gap | AC | Type | Reason | Handling |
|---|---|---|---|---|
| Whether the pending message is clear and reassuring | AC4 | Human judgement | Tests can check the statements, not whether customers understand them | Scenario 6 |

There are no `CSS-layout-dependent` gaps.

## TDD notes

- All 19 tests should fail now, assuming the payment flow does not exist yet.
- U4, U6, I2 and N1–N4 check that something is absent, so an empty implementation could pass them. Each must first confirm that its flow ran, by failing setup if it did not. Do not add payment-outcome assertions to the NFR test bodies.
- Run Node tests with `npm test`. Confirm whether `scripts/run-all-tests.js` finds new files automatically or needs them registered.
- The Playwright command was not supplied. Check the `package.json` scripts before adding it to CI.

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-verification.md`

## Card payment at checkout: what to check

**Use this script:** before coding, to agree the behaviour is right; after release to the test site, to check it works; and in demos, as a walkthrough.

### Setup

1. Ask the development team for the test site address. **Do not use the live site.**
2. Ask a developer to be available for Scenarios 2, 4, 5 and 6.
3. Use only these test details, **never a real card**:

| Field | Value |
|---|---|
| Card number | 4111 1111 1111 1111 |
| Expiry date | 11/39 |
| Security code | 739 |

Button and field names below are provisional because no screen designs were supplied. Update them to match the final screens.

**Reset before each scenario, unless told otherwise:** open a new private browser window, go to the test site and add one item to the basket.

### Scenario 1: Paying with a valid card (AC1)

1. Open the basket and click **Checkout**.
2. Type the test card details.
3. Click **Pay**.

**You should see:** a payment confirmation screen, within the same site, showing a transaction reference.

**It is wrong if:** the reference is missing or blank, or you remain on the payment form.

Write down the reference and time for Scenarios 2 and 5.

☐ Pass ☐ Fail  Notes:

### Scenario 2: Card details are not kept (AC2)

*Continue from Scenario 1. Do not reset.*

1. Give the developer your transaction reference.
2. Ask them to show you everything the application saved for that payment.
3. Look for the full card number, the expiry date and the security code.

**You should see:** a saved payment, with none of those three details anywhere. Any space meant for them is empty.

**It is wrong if:** any of the three appears, even inside a longer block of text.

☐ Pass ☐ Fail  Notes:

### Scenario 3: Mistyped card number (AC3)

1. Open the basket and click **Checkout**.
2. Type the card number **4111 1111 1111 1112**. The last digit is deliberately wrong.
3. Type the usual expiry date and security code.
4. Click **Pay**.

**You should see:** an error at the card number field saying the number is invalid. You stay on the payment form.

**It is wrong if:** the error does not identify the card number, another field is blamed, or a confirmation or "being processed" message appears.

*The automated tests check that nothing was sent.*

☐ Pass ☐ Fail  Notes:

### Scenario 4: Payment company does not answer (AC4)

1. Ask the developer to switch the test site to "payment company not responding".
2. Open the basket and click **Checkout**.
3. Type the valid test card details and click **Pay**.
4. Wait a little over 10 seconds.
5. Ask the developer to show you the saved payment.

**You should see:** a message saying your payment is being processed and that you will receive confirmation by email. The saved payment is marked "pending" and has a reference.

**It is wrong if:** the page waits indefinitely, says the payment succeeded or failed, or the saved payment has no reference.

Leave this page open for Scenario 6.

☐ Pass ☐ Fail  Notes:

### Scenario 5: Card details are not in the activity records (security requirement)

1. Give the developer the times of your Scenario 1 and Scenario 4 payments.
2. Ask them to search the application's activity records around those times for the full card number, expiry date and security code.

**You should see:** activity for both payments, with none of the three card details.

**It is wrong if:** any card detail appears, or there are no records to search. No records means the check has not been done.

☐ Pass ☐ Fail  Notes:

### Scenario 6: Is the "being processed" message clear? (manual check)

*Continue from the page left open in Scenario 4.*

1. Read the message as if you were a customer who had just paid.
2. Without help, answer: Has my payment finished? What happens next? Should I pay again?

**You should find:** it is clear that the payment is not finished yet and that an email will follow.

**It is wrong if:** you think the payment failed, or cannot tell what happens next. If you are unsure whether to pay again, record it, as the story does not yet cover this.

**Afterwards:** ask the developer to switch the test site back to normal.

☐ Pass ☐ Fail  Notes:

### Sign-off

| Moment | Name | Date | Result |
|---|---|---|---|
| Before coding | | | |
| After merge | | | |
| Delivery review | | | |

---

# Completion summary

**Test plan drafted for Process card payment at checkout**

- **Technical plan:** 9 unit, 3 integration, 3 E2E and 4 NFR tests; 4 of 4 ACs covered
- **Verification script:** 6 scenarios (4 AC, 1 security, 1 manual gap)
- **Test data:** self-contained; sandbox credentials to confirm

**Pipeline state was not updated.** Apply this to the story in `.github/pipeline-state.json`, setting `updatedAt` to the time of the write:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 19,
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

`e2eToolingRequired` is `false` because the skill reserves it for layout-dependent ACs. E1–E3 and N4 still need Playwright.

Also outstanding:
- **Timing record:** not written, and I have no reliable start time to supply.
- **`workspace/capture-log.md` (source: agent-auto):** add the AC4 reference assumption, the AC3 hosted-fields assumption, and the manual check of the pending message.

**Next step:** settle the AC4 reference and AC3 validation questions, then have a domain expert sign off the verification script. Run /definition-of-ready after that.