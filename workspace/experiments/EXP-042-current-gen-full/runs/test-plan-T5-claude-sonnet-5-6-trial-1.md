# Test plan: CHK-2.1, Process card payment at checkout

**Resolve these before `/definition-of-ready`:**

1. **AC4 cannot be met as written.** The story says the gateway returns the transaction reference (AC1). If the gateway doesn't respond, there is no gateway reference to record. I have assumed the application generates its own reference before calling the gateway, sends it with the request and stores it. AC4 tests are **provisional** until the story says this and the SDK is confirmed to support it.
2. **The test runner is unconfirmed.** I couldn't read `package.json`, so commands show `<TEST_COMMAND>`.
3. **Nothing has been saved.** I have no file tools, so both outputs and the state update are below for you to apply.

**Choices made for you**

| Step | Choice |
|---|---|
| Story and review | CHK-2.1; review assumed passed |
| Test stack | Option 1 (repo's configured stack) |
| Test data | Option 6 (mixed) |
| Layout-dependent ACs | None found |
| AC4 | Option 2 (rewrite). Provisional tests are written against the proposed wording |

Proposed AC4: *"…the payment is marked as pending, and the **application's payment reference, generated before the request was sent**, is recorded for reconciliation."*

---

## Output 1: Technical test plan

`artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-at-checkout-test-plan.md`

*The repo template wasn't available, so check the layout against `templates/test-plan.md`.*

### Test data strategy

| Item | Source | Used for |
|---|---|---|
| Valid card `4111111111111111`, expiry `11/2039`, CVV `737` | Synthetic, gateway sandbox test PAN | AC1, AC2, AC4, NFR |
| Luhn-invalid card `4111111111111112` | Synthetic | AC3 |
| Fake gateway SDK (success, delayed, silent, error) | Mock | Automated tests |
| Gateway sandbox | External | Manual scenarios |
| Basket with one item | Created in test setup, removed in teardown | All |

- **PCI:** test card numbers only. No real or production-derived card data.
- **Owner:** automated tests generate their own data.
- ⚠️ **Possible data gap:** sandbox credentials and a way to force a timeout are not confirmed. The developer or platform owner needs to provide both.

### AC coverage

| AC | Unit | Integration | Manual | Status |
|---|---|---|---|---|
| AC1 | U4 | I1, I2 | S1 | Covered |
| AC2 | — | I3 | S2 | Covered |
| AC3 | U1 | I4 | S3 | Covered against a fake SDK; real hosted fields manual |
| AC4 | U2, U3 | I5, I6 | S4 | Provisional |
| NFR-SEC-1 | — | N1–N4 | S5 | Partly manual |

### TDD rules for this story

Several requirements say something must **not** happen, so a test could pass before any code exists.

- **AC tests** first assert that the expected behaviour occurred (a record exists, or an error is shown), then assert the absence.
- **NFR tests** assert only the absence. Their setup helper must throw if the payment entry point is missing or the flow was never run. This keeps them failing now without borrowing another AC's assertions.

### Unit tests

| ID | Test | AC | Precondition → action | Expected result | Edge |
|---|---|---|---|---|---|
| U1 | Shows card number error when the field reports invalid | AC3 | Fake hosted field → emit "card number invalid" | Error is attached to the card number field; other fields show no error | No |
| U2 | Treats a reply just inside the limit as success | AC4 | Fake clock, gateway replies at 9,999 ms → submit | Result is success, not pending | Yes |
| U3 | Returns pending when the gateway is silent | AC4 | Fake clock, gateway never replies → advance to 10,001 ms | Result is pending and carries the application reference | Yes |
| U4 | Displays the reference on confirmation | AC1 | Success result with reference `TXN-TEST-001` → render | Confirmation screen shows `TXN-TEST-001` | No |

### Integration tests

| ID | Test | AC | Seam and action | Expected result |
|---|---|---|---|---|
| I1 | Processes a valid payment through the gateway | AC1 | Payment service to fake SDK → submit basket payment | Gateway called exactly once with the basket amount; response carries the gateway's reference |
| I2 | Takes the customer to confirmation | AC1 | Checkout UI to payment service → enter card and confirm | Confirmation screen shows the same reference the fake gateway returned |
| I3 | Stores no card data after success | AC2 | Payment service to database → complete payment, then read every column of every table | A transaction record with the reference exists; no PAN, CVV or expiry value appears anywhere |
| I4 | Blocks an invalid card before anything is sent | AC3 | Checkout UI to SDK and server → enter `4111111111111112`, submit | Card number error shown; zero payment or tokenise calls; zero requests to the application's payment endpoint; no request body contains the card values |
| I5 | Persists a pending payment on timeout | AC4 | Payment service to database → silent gateway, advance 10,001 ms | One record with status pending and the application reference; that reference was also sent to the gateway |
| I6 | Tells the customer the payment is processing | AC4 | Payment service to UI → same setup | Message says the payment is being processed and email confirmation will follow; no success confirmation or failure message |

### NFR tests (NFR-SEC-1)

| ID | Test | Action | Assertion |
|---|---|---|---|
| N1 | No card data in logs on success | Run a successful payment, capture all log output | Captured logs contain no card values |
| N2 | No card data in logs on failure paths | Run a timeout, then a gateway error whose payload echoes the request | Captured logs contain no card values |
| N3 | No card data in the database on failure paths | Run the same two paths, read all tables | No card values stored |
| N4 | No card data sent outside the gateway boundary | Record all outbound traffic during payment, including analytics and error reporting | No card values sent to any destination other than the gateway |

**Matching rules:** check the PAN both unspaced and grouped in fours, and expiry as `11/39`, `11/2039`, `1139` and separate month and year fields. Match CVV `737` as a whole field value, not a substring, to avoid false hits in timestamps or IDs. Don't assert how logs are sanitised.

**Hosted fields limit:** in that configuration card values never reach the server, so server-side tests N1–N3 could pass without proving much. S5 checks the real browser flow. N1–N4 should inject card values into the fake SDK's inputs and error payloads so there is something to leak.

### Gap table

| Gap | Type | Handling | Risk and action |
|---|---|---|---|
| Real gateway iframes: validation and card data isolation (AC3, NFR-SEC-1) | Third-party dependency | Manual, S3 and S5 | Record in `/decisions` as RISK-ACCEPT, or automate if a browser test framework exists |
| Gateway-generated vs application reference (AC4) | Story defect | Provisional tests | Rewrite AC4 |
| Email confirmation is promised but no AC covers sending it | Missing requirement | Not tested | Confirm which story delivers it; without one, the customer message is untrue |

**Behaviour the story doesn't define** (no tests written): declined card, gateway error other than timeout, late gateway reply after pending, reconciliation itself, and double-clicking Confirm. Late replies and double submission carry a risk of wrong order status or double charging, so I recommend adding ACs for them.

**Also check:** the constraints allow "direct card data" and use hosted fields only "where available". Confirm that hosted fields will be used. If card data passes through your own code, the PCI scope changes, AC3 needs its own Luhn validator tests, and this plan should be revised.

---

## Output 2: AC verification script

`artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-process-card-payment-at-checkout-verification.md`

**Setup**
- Use the test system only, never a real card.
- Ask a developer to start the application and confirm it is connected to the gateway's test mode. The start command is not yet confirmed.
- Developers run the automated checks with `<TEST_COMMAND>` (replace with the repo's configured command).
- Button and message wording below is assumed. Correct it to match the screen.
- Before each scenario, start a new browser session and add one item to the basket.

**S1: Paying with a valid card (AC1)**
1. Go to checkout.
2. Type card number `4111 1111 1111 1111`, expiry `11/39`, security code `737`.
3. Click **Pay**.

Expected: a confirmation screen appears with a transaction reference. Write the reference down. You stay within the application.

**S2: Card details are not kept (AC2)**
1. Complete S1.
2. Ask a developer to show you everything saved for that reference.

Expected: the payment record is there. The full card number, security code and expiry date appear nowhere.

**S3: Mistyped card number (AC3)**
1. Ask a developer to open the browser's network view so you can watch what is sent.
2. Type card number `4111 1111 1111 1112` with the same expiry and security code.
3. Click **Pay**.

Expected: an error appears next to the card number field. No confirmation screen appears and no payment is sent.

*Edge case:* change the last digit to `1` and click **Pay**. The error clears and the payment succeeds.

**S4: Gateway does not answer (AC4, provisional)**
1. Ask a developer to switch on the simulated "no reply" setting.
2. Pay with the valid card and time the wait.

Expected: after about 10 seconds, a message says your payment is being processed and you will receive email confirmation. It does not say the payment succeeded or failed. Ask the developer to confirm the payment is saved as pending with a reference.

Afterwards, ask the developer to switch the setting off.

**S5: Card details stay with the gateway (manual gap check)**
1. With a developer, open the network view and the application's logs.
2. Pay with the valid card.
3. Search both for the card number, expiry and security code.

Expected: card details appear only in messages sent to the payment gateway. They appear in nothing sent to our own system or any other service, and nowhere in the logs.

---

## Records to apply

**`.github/pipeline-state.json`** (merge into story CHK-2.1, setting `updatedAt` when you apply it):
```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 timestamp>",
  "testPlan": {
    "status": "written",
    "totalTests": 14,
    "passing": 0,
    "artefact": "artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-at-checkout-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```
The skill sets `health` to green here, but that doesn't mean the AC4 problem is resolved.

**`workspace/capture-log.md`** (source: agent-auto): "CHK-2.1: AC4 assumes an application-generated reference because a silent gateway returns none. Real hosted-field behaviour is checked manually. Absence tests have guards so they can't pass before implementation."

**Timing record:** not written to `.github/pipeline-timings.jsonl`, as I couldn't capture a start time or write the file.

**Summary:** 4 unit, 6 integration and 4 NFR tests (14 in total), plus 5 manual scenarios. All 4 ACs are covered, with AC4 provisional.

**Next step:** have a domain expert check the verification script and agree the AC4 rewrite, then run `/definition-of-ready`.