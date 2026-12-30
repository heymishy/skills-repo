I can't read or write files in this session, so I can't check the entry conditions, save the artefacts, or update pipeline state. Below are both outputs as drafts for you to save. Items marked **[CONFIRM]** need your input before the plan is final.

**Not done yet:**
- **Review PASS:** not verified. Confirm `artefacts/checkout-payment-flow/` has a passing review for CHK-2.1.
- **Test runner:** not confirmed. I haven't read `package.json`, so the commands below use placeholders.
- **Pipeline state and capture log:** not updated. See the end of this response.

---

## Output 1: Technical test plan

**Save to:** `artefacts/checkout-payment-flow/test-plans/chk-2-1-test-plan.md`
**Story:** CHK-2.1 — Process card payment at checkout
**Test runner:** [CONFIRM — read from `package.json` `scripts.test`]

### Test data strategy

| Item | Decision |
|---|---|
| Source | Mixed. AC1 and AC2 use gateway sandbox test PANs. AC3 and AC4 use a mocked gateway SDK. |
| Valid test PAN | 4111111111111111 (gateway sandbox Visa test PAN) |
| Invalid PAN (Luhn fail) | 4111111111111112 |
| CVV / expiry | Distinctive test values (e.g. CVV `737`, expiry a future date). Chosen so they cannot match real data in logs or DB. |
| PCI scope | Sandbox PANs are not real cardholder data. Never use production or de-identified production card data for this story. |
| Ownership | Self-contained. Each test creates and tears down its own payment records. |
| Dependency | **TEST DATA GAP:** gateway sandbox credentials must be available in CI. If not, AC1 and AC2 integration tests cannot run. |

### AC coverage

| AC | Test level | Tests |
|---|---|---|
| AC1 | Integration (sandbox), Unit | T-01, T-02 |
| AC2 | Integration (DB assertion) | T-04 |
| AC3 | Unit (mocked SDK, network spy) | T-05 |
| AC4 | Integration (fake clock, mocked gateway) | T-07, T-08 |
| NFR-SEC-1 | Integration (log, DB, outbound capture) | T-09 |

No AC depends on CSS layout or rendered position, so no E2E framework is needed for this story.

### Test list (all written to fail before implementation)

**T-01 — AC1: valid card produces confirmation with transaction reference** (Integration)
- Precondition: basket has one item; sandbox gateway reachable.
- Action: submit checkout with PAN 4111111111111111, valid future expiry, test CVV.
- Expected: gateway returns a transaction reference; response status is success; confirmation screen contains that exact reference.
- Currently fails: payment flow not implemented.

**T-02 — AC1: confirmation component renders reference** (Unit)
- Precondition: fixture reference `TXN-TEST-0001`.
- Action: render confirmation with that fixture.
- Expected: reference text appears on screen exactly as supplied.

**T-04 — AC2: no raw card data persisted after a successful transaction** (Integration)
- Precondition: T-01 has completed.
- Action: query the payments table for the test transaction.
- Expected: no PAN, CVV, or expiry value in any column. Schema check: no column exists for these fields.

**T-05 — AC3: Luhn failure blocks submission** (Unit)
- Precondition: gateway SDK mocked; outbound HTTP spy active.
- Action: enter PAN 4111111111111112 and submit.
- Expected:
  - field-level error on the card number field;
  - SDK payment method not called;
  - zero requests to the payment endpoint;
  - no card value in any request body.

**T-07 — AC4: gateway timeout at 10 seconds marks payment pending** (Integration)
- Precondition: mocked gateway never resolves; fake clock.
- Action: submit payment; advance clock 10,000 ms.
- Expected:
  - payment status `pending` in DB;
  - customer sees the pending message (wording **[CONFIRM]**), which mentions being processed and email confirmation;
  - transaction reference recorded for reconciliation.

**T-08 — AC4: boundary — response at 9,900 ms is not pending** (Integration)
- Precondition: mocked gateway resolves at 9,900 ms with success.
- Expected: status `completed`; no pending message; no pending record.

**T-09 — NFR-SEC-1: card data not in logs, DB, or outbound traffic** (Integration)
- Precondition: full flow run with test PAN, CVV, and expiry.
- Action: capture application logs, the DB rows written, and all outbound HTTP calls excluding the gateway host.
- Expected: none contain the PAN, CVV, or expiry test values.
- Scope: negative constraint only. Per EXP-007, this test does not assert that the gateway was called. That belongs in T-01.

### Gap table

| Gap | Gap type | Handling | Action needed |
|---|---|---|---|
| Luhn validation may run inside gateway hosted fields, which the app DOM cannot observe | Third-party boundary | Unit test T-05 covers the app-side path. Add a manual scenario (S3) and confirm against gateway docs. | Confirm where validation runs **[CONFIRM]** |
| Transaction reference when gateway never responds | Design ambiguity | T-07 cannot assert a reference that the app has not generated | See question 2 below |
| AC4 timeout cannot be triggered reliably in sandbox | Environment | Automated with fake clock. Manual scenario S4 only if the gateway offers a delay mode. | Confirm gateway delay support **[CONFIRM]** |

---

## Output 2: AC verification script

**Save to:** `artefacts/checkout-payment-flow/verification-scripts/chk-2-1-verification.md`

**Setup**
1. Use the test environment, not production.
2. Put one item in the basket.
3. Use card number `4111 1111 1111 1111`, any future expiry, CVV `737`.
4. Do not use a real card.

**Scenario 1 — AC1: Pay by card and see confirmation**
1. Click Checkout.
2. Enter the card details from Setup.
3. Click **Pay**.
4. **Expected:** a confirmation screen appears showing a transaction reference. Write it down.

**Scenario 2 — AC2: No card details are stored**
1. Using the reference from Scenario 1, open the payment record (database or admin view).
2. **Expected:** no card number, CVV, or expiry date appears anywhere in the record.
3. *If you do not have database access, skip this step. It is covered by an automated test.*

**Scenario 3 — AC3: Invalid card number is rejected** 🔴
1. Start a new checkout with one item in the basket.
2. Enter card number `4111 1111 1111 1112`. Use the same expiry and CVV as Setup.
3. Click **Pay**.
4. **Expected:** an error appears directly under the card number field. The payment does not go through and no confirmation appears.
5. **Negative check:** open browser developer tools, Network tab. **Expected:** no request to the payment is sent after clicking Pay.
6. *Marked 🔴 because the Network check is manual-only.*

**Scenario 4 — AC4: Slow payment shows pending message** 🔴
1. *Requires the gateway's delay mode. If unavailable, mark this scenario "not run — automated only" and record it in the gap log.*
2. Start a payment and trigger the gateway delay.
3. Wait 10 seconds.
4. **Expected:** the message **[CONFIRM WORDING]** appears, saying the payment is being processed and that an email confirmation will follow.
5. **Negative check:** the message must not say the payment failed.

**Scenario 5 — NFR-SEC-1: Card details are not in logs**
1. After Scenario 1, search the application logs for `4111` and `737`.
2. **Expected:** no matches.

---

## Open questions

1. **Test runner:** what is `npm test` in this repo? I need it to finalise the commands.
2. **AC4 reference:** if the gateway never responds, where does the transaction reference come from? The app will likely need to generate a reference before calling the gateway and use it as an idempotency key. This is a design decision for the story owner, and T-07 depends on it.
3. **AC4 message:** what is the exact pending message wording?
4. **AC3 validation:** does Luhn validation run in the app or inside the gateway's hosted fields? This decides whether T-05 is the main test or a supporting one.
5. **Sandbox:** are gateway sandbox credentials and a delay or timeout mode available for CI?

---

## Pipeline state

I haven't updated `.github/pipeline-state.json`, the timing log, or `workspace/capture-log.md`. If you want those updated, either enable file access or apply these changes:

- `stage: "test-plan"`, `testPlan.status: "written"`, `testPlan.totalTests: 7`, `testPlan.passing: 0`, `testPlan.artefact` set to the plan path above
- `acTotal: 4`, `acVerified: 0`, `health: "green"`
- `hasLayoutDependentGaps: false`, `e2eToolingRequired: false`

Once questions 1 to 3 are answered, I can finalise the plan and verification script.