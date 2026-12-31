# Test Plan: CHK-2.1 Process card payment at checkout

**Entry conditions:** Assumed met per your instruction. The story artefact has four Given/When/Then ACs, and the review report is assumed to be PASS with no unresolved HIGH findings.

**Important limitations in this run:**
- I have no tools, so I cannot read `package.json`, write files, or update pipeline state. The file contents and state updates below are ready to save manually.
- The skill requires confirming the test runner from `package.json` before writing verification commands. I could not do that, so the commands are placeholders marked `[CONFIRM]`.

## Decisions taken (non-interactive run)

| Step | Decision | Rationale |
|------|----------|-----------|
| 1. Story confirmed | Yes | Story and ACs supplied |
| 2. Test context | Option 1, repo standard | Recommended. Runner **unconfirmed**, see blocker below |
| 3. Test data strategy | Option 6, mixed | ACs need different sources: unit tests use mocked gateway, integration and NFR tests use gateway sandbox PANs |
| 3 follow-up (PCI scope) | Not triggered | Data is sandbox test PANs, not de-identified production data |
| 3a. Layout-dependent ACs | None detected | No drag-drop, coordinates, CSS-position, or visual-layout assertions. The hosted-fields iframe is an integration boundary, not a layout dependency |
| 4. AC coverage | None flagged | AC4 (10-second timeout) is testable with a mocked gateway and controlled clock |

**Blockers and gaps:**
- ⚠️ **RUNNER BLOCKER:** Test runner not confirmed from `package.json`. Confirm before the coding agent runs anything.
- ⚠️ **TEST DATA GAP:** Gateway sandbox credentials and test PAN access are not confirmed. Integration and NFR tests depend on this. Unit tests do not. Record as DEPENDENCY in `/decisions` or resolve before `/definition-of-ready`.

---

## Output 1: Technical test plan

**Save to:** `artefacts/checkout-payment-flow/test-plans/chk-2-1-process-card-payment-test-plan.md`
*(Feature and story slugs are derived from the discovery reference and story ID. Confirm they match your conventions.)*

### Test data strategy

| Item | Value |
|------|-------|
| Strategy | Mixed (option 6) |
| Unit tests | Synthetic data in test setup. Gateway SDK mocked |
| Integration tests | Gateway sandbox test PANs (e.g. `4111111111111111`). Not real cards |
| NFR tests | Gateway sandbox test PANs. Log output sanitised by the pipeline. Assert absence of values only |
| PCI scope | Sandbox PANs only. No live card data in any test or log |
| Data owner | Platform team to confirm sandbox access (see gap G1) |

**Invalid card fixture:** `4111111111111112` (fails Luhn, used in AC3 tests)

### TDD discipline

All 12 tests below must fail before implementation. No code exists yet, so each test should fail on first run. Any test that passes before implementation is testing the wrong thing and must be reported.

### AC coverage table

| AC | Summary | Unit | Integration | NFR | Coverage status |
|----|---------|------|-------------|-----|-----------------|
| AC1 | Payment processed, reference returned, confirmation shown | U3, U4 | I1 | — | Covered |
| AC2 | No raw card data in database after transaction | U5 | I2 | N1 | Covered |
| AC3 | Luhn failure: field error, no gateway call, no card data to server | U1, U2 | I4 | — | Covered |
| AC4 | Gateway timeout at 10s: pending, customer message, reference recorded | U6, U7 | I3 | — | Covered |
| NFR-SEC-1 | No PAN, CVV, or expiry in logs, database, or outside gateway boundary | — | — | N1, N2 | Covered |

**Gap table:**

| Gap ID | Type | Affected | Handling |
|--------|------|----------|----------|
| G1 | Test data dependency: sandbox credentials not confirmed | I1–I4, N1, N2 | Unit tests proceed with mock. Integration and NFR tests blocked until sandbox access confirmed. Record as DEPENDENCY |

No `CSS-layout-dependent` gaps. No Unit or Integration test covers layout behaviour.

### Unit tests

| ID | Test name | AC | Precondition | Action | Expected result | Edge case |
|----|-----------|----|--------------|--------|-----------------|-----------|
| U1 | Card form rejects a number failing Luhn check and flags the card number field | AC3 | Form rendered, gateway mock with call counter | Enter `4111111111111112`, submit | Field-level error on card number field; gateway mock call count is 0 | Yes: Luhn failure |
| U2 | Card form accepts a Luhn-valid number without a field error | AC3 | Form rendered | Enter `4111111111111111`, submit | No field error on card number field | Yes: boundary of valid input |
| U3 | Confirmation view displays the transaction reference returned by the gateway | AC1 | Gateway response stub with reference `TXN-TEST-001` | Render confirmation with that response | Confirmation screen shows `TXN-TEST-001` | No |
| U4 | Payment service returns an error when gateway success response lacks a transaction reference | AC1 | Gateway stub returns success with no reference | Call payment service | Service returns error; no confirmation rendered | Yes: missing reference |
| U5 | Transaction record model has no PAN, CVV, or expiry fields | AC2 | Transaction model loaded | Inspect model schema and serialised output for a sample transaction | No attribute or property named for PAN, CVV, or expiry; serialised output contains none of them | No |
| U6 | Payment is marked pending when gateway does not respond within 10 seconds | AC4 | Gateway stub never resolves; fake clock | Advance clock to 10,000 ms | Payment status is `pending`; reference recorded; pending message returned | No |
| U7 | Payment is not marked pending at 9,999 ms | AC4 | Gateway stub never resolves; fake clock | Advance clock to 9,999 ms | Payment status is not `pending`; no timeout message | Yes: boundary |

### Integration tests

| ID | Test name | AC | Precondition | Action | Expected result |
|----|-----------|----|--------------|--------|-----------------|
| I1 | Successful card payment via gateway returns and persists transaction reference | AC1 | Gateway sandbox available (G1); basket with one item | Submit checkout with `4111111111111111` and valid expiry and CVV | Gateway returns reference; reference stored with transaction; confirmation screen shows it |
| I2 | No card data in database after successful payment | AC2 | I1 completed | Query all transaction and payment tables for PAN, CVV, and expiry columns and values | All card field values are null or absent for the test transaction |
| I3 | Gateway timeout marks payment pending and records reference | AC4 | Gateway sandbox or timeout simulator (G1); fake or controlled timeout | Submit payment; allow gateway to exceed 10 s | Database row status is `pending`; reference recorded; customer sees processing message referencing email confirmation |
| I4 | Luhn-failing card submits no request to gateway or server | AC3 | Gateway adapter spy; server request capture | Submit `4111111111111112` | Gateway adapter spy has 0 calls; no outbound request body contains the card number |

### NFR tests

**Scope rule applied:** NFR tests assert only the stated NFR. AC-level outcomes (such as gateway calls and successful payments) belong in the AC tests.

| ID | Test name | NFR | Precondition | Action | Expected result |
|----|-----------|-----|--------------|--------|-----------------|
| N1 | Card field values do not appear in application logs or database after success, decline, and timeout flows | NFR-SEC-1 | Log capture active; sandbox PANs (G1) | Run each payment flow; scan captured logs and database | Test PAN, CVV, and expiry values are absent from all captured log output and all database fields |
| N2 | Card field values are sent only to the gateway integration boundary | NFR-SEC-1 | Outbound request capture active | Run a successful payment flow; inspect all outbound requests | Card field values appear only in requests to the gateway endpoint; no other destination receives them |

*Note: N1 and N2 assert absence and boundary only. They do not assert the sanitisation mechanism or any payment outcome.*

---

## Output 2: AC verification script

**Save to:** `artefacts/checkout-payment-flow/verification-scripts/chk-2-1-process-card-payment-verification.md`

**Setup (for the person running this):**
1. Start the application in test mode. **[CONFIRM]** The exact start command. If the server does not load `.env` automatically, load it first:
   - PowerShell: `Get-Content .env | Where-Object { $_ -notmatch '^#' -and $_ -ne '' } | ForEach-Object { $k,$v = $_ -split '=',2; Set-Item "env:$k" $v }` then `[CONFIRM ENTRY POINT]`
   - bash: `export $(grep -v '^#' .env | xargs) && [CONFIRM ENTRY POINT]`
2. Add an item to the basket.
3. Use only test card numbers from the payment gateway sandbox. **Never use a real card.**

**Automated checks:** **[CONFIRM]** the test command from `package.json` scripts. Do not run until confirmed.

### Scenario 1: Successful card payment (AC1)

1. Go to checkout.
2. Enter card number `4111 1111 1111 1111`, a future expiry date, and any CVV.
3. Click **Confirm payment**.

**Expected:** A payment confirmation screen appears. It shows a transaction reference beginning with a code from the gateway. The reference is not blank.

### Scenario 2: No card details stored after payment (AC2)

Run after Scenario 1, using a sandbox test account with database read access.

1. Open the transaction record for the Scenario 1 payment.
2. Check every field for card number, CVV, and expiry date.

**Expected:** None of these fields contain a value. Fields are empty or absent.

### Scenario 3: Invalid card number is rejected before submission (AC3)

1. Go to checkout.
2. Enter card number `4111 1111 1111 1112`, a future expiry date, and any CVV.
3. Click **Confirm payment**.

**Expected:** The card number field shows a validation error identifying it as invalid. The page does not move to confirmation. The payment gateway receives no request (check gateway sandbox logs if available).

**Negative check:** If the error appears on a different field, or the form submits, this scenario fails.

### Scenario 4: Slow gateway shows a processing message (AC4)

*Requires a gateway timeout simulator or sandbox delay setting. [CONFIRM availability, see G1.]*

1. Enable the gateway delay setting for 15 seconds.
2. Go to checkout, enter `4111 1111 1111 1111`, and confirm payment.
3. Wait 10 seconds.

**Expected:** The customer sees a message saying the payment is being processed and they will receive an email confirmation. A transaction reference is shown or recorded for reconciliation. The payment is not shown as failed or complete.

### Scenario 5: Card data absent from logs (NFR-SEC-1)

*Run after Scenarios 1 to 4.*

1. Open the application log output for the test session.
2. Search for `4111111111111111`, the CVV you entered, and the expiry date.

**Expected:** None of these values appear in the log output.

**Negative check:** If any card value appears in the logs, this scenario fails. Report it as a security defect immediately.

---

## Pipeline state and capture (manual save required)

I could not write these files. Save them as follows.

**1. `.github/pipeline-state.json`** (project repo): add or update the entry for `chk-2-1-process-card-payment`:

```json
{
  "stage": "test-plan",
  "updatedAt": "[ISO 8601 now]",
  "testPlan": {
    "status": "written",
    "totalTests": 12,
    "passing": 0,
    "artefact": "artefacts/checkout-payment-flow/test-plans/chk-2-1-process-card-payment-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

**2. `.github/pipeline-timings.jsonl`:** append one record. I could not capture the real start time, so record it from the start of this run:

```json
{"skill":"test-plan","featureSlug":"checkout-payment-flow","storySlug":"chk-2-1-process-card-payment","stage":"test-plan","startedAt":"[ISO 8601 start time of this run]"}
```

Use `scripts/lib/pipeline-timings.js` if available. A write failure here does not block completion.

**3. `workspace/capture-log.md`** (source: agent-auto):

- Test data strategy: mixed (mock for unit tests, gateway sandbox PANs for integration and NFR tests).
- Gap G1: gateway sandbox access is unconfirmed and blocks integration and NFR tests. Record as DEPENDENCY in `/decisions`.
- No layout-dependent ACs. No E2E tooling required by this story.
- Test runner unconfirmed. Verification commands are placeholders.

---

## Completion summary

**Test plan complete for Process card payment at checkout** (with blocker and gap noted)

- Technical test plan: 7 unit, 4 integration, 2 NFR tests (12 total). 4 of 4 ACs covered. NFR-SEC-1 covered.
- Verification script: 5 scenarios (4 AC, 1 NFR). 0 manual layout scenarios.
- Test data: Mixed. ⚠️ Gap G1 (sandbox access unconfirmed).
- ⚠️ **Runner blocker:** Confirm the test command from `package.json` before the coding agent runs anything.

**Recommended next step:** Confirm the test runner and sandbox access, then share the verification script with a domain expert. That review is the human gate before coding begins.

Pipeline state update: **not written** (no file access). Save the state block above manually.