# Test plan run: Process card payment at checkout (CHK-2.1)

**Non-interactive run decisions.** Each skill prompt was answered with the recommended option:

- **Step 1 (story):** Yes. Story loaded with 4 ACs. Review assumed PASS, per your note.
- **Step 2 (test context):** Option 1, the repo's configured stack. I could not read `package.json` in this run, so the runner is **unconfirmed**. Verification commands below use `npm test` as a placeholder. Confirm the runner before the coding agent starts.
- **Step 3 (test data):** Option 6, mixed.
  - AC1, AC3 and the happy-path AC4 use gateway sandbox test PANs.
  - The 10-second gateway timeout (AC4) uses a mocked gateway with a controllable delay.
  - AC2 uses a seeded database.
  - Data is not de-identified production data, so no PCI follow-up question applies.
- **Step 3a (E2E / layout detection):** No AC mentions drag-and-drop, CSS layout, coordinates or rendered position. No E2E tooling is required.
- **Step 4 (AC coverage):** No AC flagged as untestable.

**Files not written.** I have no file-write or command tools in this run, so I could not save the two artefacts, append the timing record, update `pipeline-state.json`, or write to `workspace/capture-log.md`. The complete content for each is included below so it can be saved as specified. I cannot confirm those writes as complete.

---

## Output 1: Technical test plan

**Save to:** `artefacts/checkout-payment-flow/test-plans/process-card-payment-at-checkout-test-plan.md`
*(Story slug assumed from the title. Adjust if your convention differs.)*

### Test data strategy

| Item | Decision |
|---|---|
| Source | Mixed (see below) |
| Happy path and validation (AC1, AC3) | Gateway sandbox test PANs, e.g. 4111111111111111. Not real card numbers. |
| Gateway timeout (AC4) | Mocked gateway with controllable delay. Fake timers in unit tests; stub delay in integration. |
| Persistence (AC2) | Seeded test database. Post-payment queries for PAN, CVV and expiry must return null/empty. |
| Log scanning (NFR-SEC-1) | Sanitised test-run log output. Assert that card values do not appear. Do not assert the sanitisation mechanism. |
| PCI scope | Test PANs only. No production data. Card values must never be written to fixtures or logs. |
| Owner | Self-contained where possible. Sandbox credentials are a shared dependency (see gaps). |

### TDD discipline

All tests are written before implementation and must fail now. No passing-before-implementation tests were identified.

### AC coverage table

| AC | Unit | Integration | NFR | Covered |
|---|---|---|---|---|
| AC1 | UT-04 | IT-01 | | Yes |
| AC2 | UT-06 | IT-02 | NT-01 | Yes |
| AC3 | UT-01, UT-02, UT-03 | IT-03 | | Yes |
| AC4 | UT-05 | IT-04 | | Yes |
| NFR-SEC-1 | | | NT-01 | Yes |

### Unit tests

**UT-01: Luhn validator rejects a card number that fails the Luhn check** (AC3)
- Precondition: validator loaded.
- Action: validate `4111111111111112`.
- Expected: result is invalid, with reason `luhn`.
- Edge case: yes. Valid `4111111111111111` must return valid, as a control.

**UT-02: Card number field error is set when the number is invalid** (AC3)
- Precondition: checkout form in initial state.
- Action: enter `4111111111111112` in the card number field and attempt submit.
- Expected: form error is attached to the `cardNumber` field only. The error message matches the copy approved in design. **Message text is not in the story, so it is a gap (G-02).**

**UT-03: Invalid card submit does not call the gateway** (AC3)
- Precondition: gateway client is a spy.
- Action: submit with an invalid card number.
- Expected: gateway `send`/`charge` call count is 0. No request is queued.

**UT-04: Successful payment returns a confirmation view model with the transaction reference** (AC1)
- Precondition: gateway double returns success with reference `TXN-TEST-001`.
- Action: call the payment service with a valid basket and test card.
- Expected: result type is `confirmed`, and the view model includes `TXN-TEST-001` and the confirmation screen identifier.

**UT-05: Gateway timeout after 10 seconds marks payment pending and records the reference** (AC4)
- Precondition: fake timers. Gateway double never resolves. Reference `TXN-TEST-002` is known to the client before the call returns.
- Action: advance the clock by 10,000 ms.
- Expected: payment status is `pending`. The reference is persisted. Customer message is the "processing, email confirmation to follow" state.
- Edge case: at 9,999 ms the status must still be in-flight, not pending.

**UT-06: Transaction record mapper excludes PAN, CVV and expiry** (AC2)
- Precondition: payment input containing PAN, CVV and expiry.
- Action: map the input to the persistence record.
- Expected: the record has no `pan`, `cvv`, or `expiry` keys and no values equal to those inputs.

### Integration tests

**IT-01: Checkout completes against the gateway test double and shows confirmation** (AC1)
- Precondition: gateway test double at HTTP boundary returns success with `TXN-TEST-003`.
- Action: POST checkout with basket and sandbox test PAN 4111111111111111.
- Expected: HTTP 200. Response contains confirmation state and `TXN-TEST-003`.

**IT-02: No card fields persist after a successful transaction** (AC2)
- Precondition: seeded database, empty transactions table.
- Action: complete IT-01's flow.
- Expected: query for card fields on the new transaction returns null/empty for PAN, CVV and expiry. Non-card fields are populated.

**IT-03: Invalid card submit sends no gateway request and no card data to the server** (AC3)
- Precondition: gateway test double records all calls. Server request capture is enabled.
- Action: submit invalid card number 4111111111111112 to the server endpoint.
- Expected: gateway call count is 0. The server does not receive a PAN in the request body. **If hosted fields validate in the iframe, this test asserts only the server-side behaviour (G-03).**

**IT-04: Delayed gateway response produces pending status, customer message and reference** (AC4)
- Precondition: gateway stub delays response beyond 10 s. Email queue is observable.
- Action: complete checkout.
- Expected: response shows the "processing, you will receive email confirmation" message. Database has a `pending` record with the reference. An email confirmation job is queued.

### NFR tests

**NT-01: Card data never appears in logs, the database, or traffic outside the gateway boundary** (NFR-SEC-1)
- Scope: per the NFR test scope rule, this test asserts only the NFR observable outcome. It does not assert gateway calls or payment success. Those belong to UT-04 and IT-01.
- Precondition: a full checkout run with sandbox PAN, CVV and expiry. Log output is captured.
- Action: scan application logs, all database tables, and outbound requests to hosts other than the gateway.
- Expected: the PAN, CVV and expiry values do not appear in any log line, any persisted column, or any outbound request to a non-gateway host.

### Gap table

| ID | AC | Gap type | Description | Action / owner |
|---|---|---|---|---|
| G-01 | All | Test data dependency | Gateway sandbox credentials are needed for IT-01 and NT-01. | Confirm credentials are available to CI. Owner: platform. Blocks the coding agent running integration tests. |
| G-02 | AC3 | Copy not specified | Field error message text is not in the story. | Confirm approved copy. Owner: design or product. UT-02 is written against a placeholder until then. |
| G-03 | AC3 | Boundary ambiguity | Architecture says hosted fields keep card data out of app JavaScript. It is unclear whether Luhn runs inside the iframe or in app code. | Confirm where Luhn runs. If in the iframe, UT-01 and UT-02 become gateway-SDK tests and the field-error contract moves to the SDK event. Owner: tech lead. |
| G-04 | AC4 | Environment | Simulating a 10-second gateway delay in a real environment is not reliable. | Use the mock delay for automated tests. Manual check in the verification script uses a test-environment stub switch. |

---

## Output 2: AC verification script

**Save to:** `artefacts/checkout-payment-flow/verification-scripts/process-card-payment-at-checkout-verification.md`

**Purpose:** pre-code sign-off, post-merge smoke test, and delivery review.

### Setup

1. Use the test environment. Do not use live payments.
2. Use only the test card number **4111 1111 1111 1111**. Expiry: any future date. CVV: any three digits. This is a gateway test card and is not a real card.
3. Before each scenario, reset the basket to contain one item.
4. Start the test server. Load environment variables first:
   - PowerShell:
     ```powershell
     Get-Content .env | Where-Object { $_ -notmatch '^#' -and $_ -ne '' } | ForEach-Object { $k,$v = $_ -split '=',2; Set-Item "env:$k" $v }
     npm start
     ```
   - bash/zsh:
     ```bash
     export $(grep -v '^#' .env | xargs) && npm start
     ```
   *(`npm start` is assumed. Confirm the start command with the runner check.)*
5. Test runner: run automated checks with `npm test`. Add the file filter for the confirmed runner.

### Scenario 1: Successful card payment (AC1)

1. Add one item to the basket and go to checkout.
2. Enter card number 4111 1111 1111 1111, a future expiry date, and CVV 123.
3. Click **Pay now**.

**Expected:**
- A confirmation screen appears.
- It shows a transaction reference, starting with `TXN-`.
- The reference matches the one in the test gateway log for this payment.

**Negative check:** the page does not stay on the payment form, and no error appears.

### Scenario 2: Card details are not stored after payment (AC2)

1. Complete Scenario 1.
2. Open the test database viewer and find the most recent row in the `transactions` table.

**Expected:**
- The card number, CVV and expiry columns are empty.
- The amount, currency and reference columns are filled in.

**Negative check:** no column contains `4111`, `123`, or any expiry value.

### Scenario 3: Invalid card number is rejected before payment (AC3)

1. Go to checkout with one item in the basket.
2. Enter card number **4111 1111 1111 1112**. Enter a future expiry date and CVV 123.
3. Click **Pay now**.

**Expected:**
- The card number field shows an error message. The message is the approved copy from design.
- No other field is marked as wrong.
- No payment is made. The confirmation screen does not appear.

**Negative check:** the gateway test log shows no payment request for this attempt.

### Scenario 4: Slow gateway response shows a processing message (AC4)

**Requires the test-environment stub switch to delay the gateway response beyond 10 seconds. Ask the platform team to enable it.**

1. Enable the delay stub.
2. Complete checkout with the test card from Scenario 1.
3. Wait for the page to respond.

**Expected:**
- The page says the payment is being processed and that the customer will receive an email confirmation.
- The page does not show a success message or a failure message.
- The database has a `pending` row with a transaction reference.

**Negative check:** no confirmation screen appears before the 10-second timeout.

### Scenario 5: Card data is not logged (NFR-SEC-1)

1. Complete Scenario 1.
2. Open the application log for the test run.
3. Search the log for `4111111111111111`, the CVV `123`, and the expiry date you entered.

**Expected:** none of the three values appears in the log.

**Negative check:** the log does show the transaction reference, so logging is working.

---

## Pipeline state and capture (content to save)

**`.github/pipeline-state.json`**, story entry:

```json
{
  "stage": "test-plan",
  "updatedAt": "2026-12-30T00:00:00Z",
  "testPlan": {
    "status": "written",
    "totalTests": 11,
    "passing": 0,
    "artefact": "artefacts/checkout-payment-flow/test-plans/process-card-payment-at-checkout-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

*(`updatedAt` should be the actual current time at save. The date above is today's date with a placeholder time.)*

**`.github/pipeline-timings.jsonl`**, one line, via `appendTimingRecord`:

```json
{"skill":"test-plan","featureSlug":"checkout-payment-flow","storySlug":"process-card-payment-at-checkout","stage":"test-plan","startedAt":"<ISO 8601 time at start of this run>"}
```

**`workspace/capture-log.md`** (source: agent-auto):
- Gap G-02: field error copy unspecified. UT-02 uses a placeholder.
- Gap G-03: Luhn validation boundary with hosted fields is unclear. UT-01 and UT-02 may move to the SDK.
- Gap G-01: gateway sandbox credentials are a shared dependency for CI.
- Test-design choice: NT-01 asserts only the NFR outcome. Gateway-call and payment-success assertions are kept in UT-04 and IT-01, per the NFR scope rule.

---

## Completion summary

**Test plan complete for Process card payment at checkout ✅** *(file not saved in this run; content above)*

- Technical plan: 6 unit | 4 integration | 1 NFR | 4 of 4 ACs covered
- Verification script: 5 scenarios (4 AC, 1 NFR) | 0 layout-dependent manual scenarios | 1 scenario requires a platform stub
- Test data: ⚠️ gap. Gateway sandbox credentials needed (G-01).
- Blocking items before `/definition-of-ready`:
  1. Confirm the test runner from `package.json`. It was not read in this run.
  2. Confirm the field-error copy (G-02).
  3. Confirm where Luhn validation runs under hosted fields (G-03).

**Recommended next step:** share the verification script with a domain expert to confirm the described behaviour, especially the AC3 error boundary. Then run `/definition-of-ready`.