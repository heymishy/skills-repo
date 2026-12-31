# Test plan: CHK-2.1, Process card payment at checkout

**The plan and script are drafted below, but I don't recommend running /definition-of-ready yet.** I couldn't save files, read `package.json` or update pipeline state. The story review is assumed to have passed, and the story has 4 Given/When/Then ACs.

## Resolve these first

1. **AC4 can't be met as written.** AC1 says the transaction reference comes *from the gateway*, but in AC4 the gateway hasn't responded. I have assumed the application creates its own reference, stores it before the call and sends it with the request. Suggested rewrite: *"…the payment is marked as pending, and the application's payment reference, which was sent to the gateway with the request, is recorded for reconciliation."*
2. **The card entry mode needs confirming.** The constraints allow "tokenised or direct card data", with hosted fields "where available". I have assumed **hosted fields**. If card data is sent directly, the application handles it, so AC3, NFR-SEC-1 and PCI scope need revisiting.
3. **Behaviour with no AC:** declined cards, gateway errors, double submission and a gateway response arriving after 10 seconds. The last two risk double charging or a payment stuck as pending. These need ACs or an explicit decision to defer.
4. **AC4 promises an email.** Nothing in this story sends it or reconciles pending payments. Confirm another story covers both, or don't show that promise to customers.

## Choices made

| Step | Choice |
|---|---|
| Story | CHK-2.1 |
| Stack | Repo's configured runner (**unconfirmed**, shown as `<TEST_COMMAND>`) |
| Test data | Option 6, mixed: gateway sandbox cards, mocked gateway, seeded test database |
| PCI | No production data used; PCI handling rules still apply to the code under test |
| Data owner | Self-contained setup and teardown |
| Untestable ACs | None, given the AC4 assumption above |
| Real-browser behaviour | E2E tests for AC1 and AC3 |

---

## Output 1: Technical test plan

Path: `artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-test-plan.md`

The repo templates weren't available, so this layout follows the skill text.

### Test data strategy

| Item | Value |
|---|---|
| Valid card | `4111111111111111` (sandbox Visa) |
| Invalid card (fails Luhn) | `4111111111111112` |
| CVV and expiry | Sandbox-accepted values, chosen to be distinctive (e.g. expiry `11/2039`, if accepted) |
| Gateway | Mock adapter for unit and integration tests; real sandbox for E2E |
| Database | Test database, reset before each test |
| Time | Fake timers for the 10-second limit |

⚠️ **Test data gap:** sandbox credentials and hosted-field configuration are not confirmed. The E2E tests need both. Owner: team lead (proposed).

### AC coverage

| AC | Unit | Integration | E2E | Manual |
|---|---|---|---|---|
| AC1 successful payment | U1, U2 | I1 | E1 | S1 |
| AC2 no card data stored | — | I2 | — | S2 |
| AC3 invalid card number | U3, U4 | — | E2 | S3 |
| AC4 gateway timeout | U5, U6, U7 | I3 | — | S4 |
| NFR-SEC-1 | — | N1, N2, N3 | — | S5 |

All tests are to be written before implementation and must fail now.

### Unit tests

| ID | Test name | Precondition → action | Expected result | Edge |
|---|---|---|---|---|
| U1 | shows confirmation with gateway reference when payment succeeds | Server returns success, reference `GW-TEST-001` → submit | Confirmation screen is shown containing `GW-TEST-001` | No |
| U2 | records gateway reference when gateway approves | Mock gateway returns `GW-TEST-001` → process payment | Gateway called once; transaction saved as successful with `GW-TEST-001` | No |
| U3 | shows card number error when hosted field reports invalid number | SDK reports card number invalid → submit | Error is attached to the card number field and no other field | No |
| U4 | sends no payment request when card number is invalid | Same as U3 → submit | Card number error present; zero calls to the payment endpoint and gateway | Yes |
| U5 | marks payment pending when gateway is silent for 10 s | Gateway never resolves → advance 10,000 ms | Status is `pending`; application reference is stored and matches the one sent to the gateway | Yes |
| U6 | treats response just inside the limit as success | Gateway resolves at 9,999 ms → process | Status is successful, not `pending` | Yes |
| U7 | shows processing message when payment is pending | Server returns `pending` → submit | Message says the payment is being processed and email confirmation will follow; no success confirmation shown | No |

In hosted-fields mode the Luhn check belongs to the SDK, so U3 tests how the application handles its result. E2 verifies the real check.

### Integration tests

| ID | Test name | Seam and action | Expected result |
|---|---|---|---|
| I1 | completes payment from request to stored record | Checkout endpoint → service → mock gateway → database. Submit a seeded basket with a test token | Response holds the gateway reference; one successful record holds the same reference |
| I2 | stores no card data after successful payment | Same path, using a gateway mock whose response includes card details | A successful record exists, and a scan of **all** tables finds no PAN, CVV or expiry |
| I3 | persists pending payment on timeout | Same path with a silent gateway | Response is `pending`; exactly one `pending` record holds the application reference |

For I2 and N2, check the PAN as a substring, including spaced and hyphenated forms. Check CVV and expiry by column name and whole value, including common expiry formats. Searching for three digits as a substring gives false failures.

### E2E tests (real browser, sandbox)

| ID | Test name | Action | Expected result |
|---|---|---|---|
| E1 | pays by card through hosted fields | Fill the basket, enter the valid test card in the hosted fields, confirm | Confirmation screen shows a non-empty gateway reference |
| E2 | rejects a Luhn-invalid number in the browser | Enter `4111111111111112`, submit | Card number field error shown; captured traffic has no payment request and no card data sent to the application server |

Hosted fields are cross-origin iframes, which simulated DOM environments can't exercise properly. If the repo has no E2E framework, record a **DEPENDENCY** in /decisions and block /definition-of-ready.

### NFR tests (NFR-SEC-1)

| ID | Test name | Action | Expected result |
|---|---|---|---|
| N1 | writes no card data to logs | Capture all logs across success, invalid-card and timeout flows | No PAN, CVV or expiry values appear |
| N2 | persists no card data in any flow | Run the same flows, then scan all tables | No PAN, CVV or expiry values appear |
| N3 | sends no card data outside the gateway boundary | In a real browser and on the server, capture all outbound traffic during the flows | Card values appear only in traffic to the gateway |

Negative tests can pass before anything is built. Each NFR test's setup must therefore error unless its flow reached an end state (success, field error or pending). This guard sits in setup, so the test assertions stay limited to the NFR. N3 also uses the browser tooling and sandbox.

### Gap table

| Gap | Type | Handling |
|---|---|---|
| AC4 reference source | Ambiguous AC | Assumption above; confirm and amend the story |
| Declines, errors, duplicates, late responses | Missing ACs | Not tested; decide before /definition-of-ready |
| Email delivery and reconciliation | Outside story | Confirm owning story |
| Logs in gateway or hosting infrastructure | Outside test harness | Manual check in S5 |

No CSS-layout-dependent gaps.

**Totals:** 7 unit, 3 integration, 2 E2E, 3 NFR (15 tests); 4 of 4 ACs covered.

---

## Output 2: AC verification script

Path: `artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-process-card-payment-verification.md`

### Setup

- Use the **test environment only**. Never enter a real card.
- Automated checks: a developer runs `<TEST_COMMAND>` (to be taken from `package.json`). The command to start the application, including any settings it needs, also has to be confirmed.
- Ask a developer for a way to make the payment provider stop responding (needed for S4).
- Use any future expiry date and security code the test provider accepts.
- Button and message wording is not defined in the story. Confirm it at sign-off.
- **Reset between scenarios:** empty the basket, close the browser window, open a new one and add an item again.

### S1: Successful payment (AC1)
1. Add an item to the basket and go to checkout.
2. Type card number `4111111111111111`, the expiry date and the security code.
3. Click the pay button.

**Expect:** a confirmation screen with a transaction reference. You stay within the application throughout.

### S2: Card details are not kept (AC2)
1. Complete S1 and write down the reference.
2. Ask a developer to search the whole database for the card number, security code and expiry date.

**Expect:** the payment record is found under your reference, and none of the three card details appear anywhere.

### S3: Mistyped card number (AC3)
1. Go to checkout and type `4111111111111112`, with expiry and security code.
2. Click the pay button, while a developer watches what the browser sends.

**Expect:** an error on the card number field. No confirmation screen. No payment is sent, and no card details reach our server.

### S4: Payment provider not responding (AC4)
1. Ask the developer to stop the test provider from responding.
2. Pay with the valid test card and time the wait.

**Expect:** after about 10 seconds, a message saying the payment is being processed and you will receive email confirmation. Ask the developer to confirm the payment is recorded as pending with a reference. The email itself is not checked here.

### S5: Card details stay private (security requirement)
1. After S1, S3 and S4, ask a developer to search all application and hosting logs for the card details.
2. Ask them to check where the browser and server sent card details.

**Expect:** nothing in any log, and card details sent only to the payment provider.

---

## Records still to be written

Nothing was written, so **pipeline state is not updated**. I also did not append the timing record to `.github/pipeline-timings.jsonl`, as I have no real start time.

Apply to the CHK-2.1 story in `.github/pipeline-state.json`, adding the current time as `updatedAt`:

```json
{
  "stage": "test-plan",
  "testPlan": {
    "status": "written",
    "totalTests": 15,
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

Set `testPlan.status` only once both files are saved. `e2eToolingRequired` is `false` because the skill ties it to layout-dependent ACs, but **E1, E2 and N3 still need browser tooling**.

Add to `workspace/capture-log.md` (source: agent-auto):
- CHK-2.1: AC4 assumes an application-generated reference.
- CHK-2.1: hosted fields assumed; E2E chosen for AC1 and AC3.

**Next step:** have a domain expert check the verification script and settle the four items at the top, then run /definition-of-ready.