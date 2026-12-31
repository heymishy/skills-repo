# Test plan run: CHK-2.1 Process card payment at checkout

**Limits of this run:** I have no file or command tools, so I could not read `package.json`, write the artefacts, update `.github/pipeline-state.json`, or append to `workspace/capture-log.md`. The full content for each is below, and you will need to save it. I also could not run the tests, so the "fails now" status is predicted, not observed.

## Decisions taken (non-interactive run)

| Step | Decision | Reason |
|---|---|---|
| Entry check | Passed | Story has 4 ACs in Given/When/Then form. Review run 1 is PASS with 0 HIGH/MEDIUM/LOW. The story artefact is assumed to exist, as instructed. |
| Step 1 | Yes, proceed | Story loaded: CHK-2.1, 4 ACs, review PASS. |
| Step 2 | Option 1, repo standard | The repo setup block gives `npm test` → `node scripts/run-all-tests.js` (plain Node `assert` scripts) and Playwright in `tests/e2e/`. I did not open `package.json` myself, so please confirm the runner before first use. |
| Step 3 | Option 6, mixed | AC1, AC3, AC4 and the NFR use gateway sandbox test PANs. AC2 uses a seeded DB. The NFR scans use sanitised test-run logs. |
| Step 3 follow-up | Not asked | The PCI follow-up applies only to de-identified production data. No production data is used. Sandbox PANs are not real cardholder data. |
| Step 3a | None triggered | No AC is layout-dependent. Hosted-field and network checks are handled by Playwright, but not for layout reasons. |
| Step 4 | None flagged | All four ACs are testable at some level. AC4's real timing is covered by a manual 🔴 scenario (see gap table). |

---

## Output 1: Technical test plan

**Save to:** `artefacts/checkout-payment-flow/test-plans/chk-2-1-process-card-payment-test-plan.md`

**Story:** CHK-2.1 Process card payment at checkout
**Discovery:** `2026-04-05-checkout-payment-flow` | **Benefit metric:** BM-CHECKOUT-001
**Runner:** `npm test` (`scripts/run-all-tests.js`, Node `assert`). E2E: Playwright, `tests/e2e/`.
**Assumption:** `run-all-tests.js` discovers files under `tests/checkout-payment/`. Confirm before first run.

### TDD status

All 15 automated tests are written to fail before implementation. Predicted failure reason: the module under test does not exist yet. Run `npm test` before implementation starts to confirm that every test fails. Any test that passes before implementation is testing the wrong thing and must be reported.

### Test data strategy

| Item | Value |
|---|---|
| Source | Mixed (option 6) |
| Valid card | Gateway sandbox Visa test PAN `4111111111111111`, CVV `123`, any future expiry |
| Invalid card (Luhn fail) | `4111111111111112` |
| Basket | Synthetic fixture generated in test setup; one item |
| DB | Seeded test schema, reset per run, torn down after |
| Gateway | Sandbox endpoint for E2E. Stub with injectable delay for integration and unit tests. |
| PCI / sensitivity | Sandbox PANs only. No production or real cardholder data may enter the test environment. |
| Blocking dependency | Gateway sandbox credentials available to the test environment (see gap table, DEP-1) |

### AC coverage table

| AC | Unit | Integration | E2E | NFR | Manual (verification script) |
|---|---|---|---|---|---|
| AC1 | U1 | I1 | E1 | | Scenario 1 |
| AC2 | | I2 | | NFR-SEC-1b | Scenario 2 |
| AC3 | U2, U3 | I3 | E2 | | Scenario 3 |
| AC4 | U4 | I4, I5 | | | 🔴 Scenario 4 |
| NFR-SEC-1 | | | | NFR-SEC-1a, 1b, 1c | Scenario 2 (supporting) |

### Unit tests

**U1: Confirmation view includes gateway transaction reference** (AC1)
- Precondition: gateway stub returns success with reference `TXN-TEST-001`.
- Action: build confirmation view model from the payment result.
- Expected: model contains `transactionReference === "TXN-TEST-001"` and a confirmation status of `CONFIRMED`.

**U2: Luhn validator accepts valid and rejects invalid numbers** (AC3)
- Precondition: none.
- Action: validate `4111111111111111` and `4111111111111112`.
- Expected: first returns `true`; second returns `false`. Edge: empty string and non-digit input both return `false`.

**U3: Invalid card number returns field error and never calls the gateway** (AC3)
- Precondition: gateway stub with call counter at zero.
- Action: submit form with `4111111111111112`.
- Expected: error object has `field === "cardNumber"` and a non-empty message. Gateway call count is `0`.

**U4: Gateway timeout marks payment pending and records reference** (AC4)
- Precondition: gateway stub that never resolves; injected timeout of 10000 ms; reference `TXN-TEST-002` issued at request time.
- Action: trigger timeout.
- Expected: payment status is `PENDING`. The reference `TXN-TEST-002` is recorded. The customer message contains the phrase "being processed" and the word "email".

**U5: Persistence mapper strips card fields before DB write** (AC2)
- Precondition: a payment record that includes PAN, CVV and expiry fields.
- Action: map the record for persistence.
- Expected: output has no `pan`, `cvv` or `expiry` keys, and no string value equal to the PAN or CVV.

### Integration tests

**I1: Valid card payment completes end-to-end at the server** (AC1)
- Precondition: seeded DB; gateway stub returns success with `TXN-TEST-003`; basket fixture with one item.
- Action: POST checkout payment with sandbox PAN, CVV and expiry.
- Expected: HTTP 200. Response contains `transactionReference === "TXN-TEST-003"`. Gateway stub called exactly once.

**I2: Stored payment record holds no card data** (AC2)
- Precondition: I1 has run.
- Action: query the payment record for `TXN-TEST-003`.
- Expected: row exists. Columns for PAN, CVV and expiry are `null` or absent for every row created in the run.

**I3: Server rejects an invalid card number if one reaches it** (AC3)
- Precondition: gateway stub call counter at zero.
- Action: POST `4111111111111112` directly to the endpoint, bypassing the form.
- Expected: HTTP 422 with `field === "cardNumber"`. Gateway call count is `0`.

**I4: Payment exceeding 10 seconds is marked pending** (AC4)
- Precondition: injected clock; gateway stub delays response by 10 001 ms; reference `TXN-TEST-004` issued at request time.
- Action: advance the clock past 10 000 ms.
- Expected: payment status `PENDING` in DB. Reference `TXN-TEST-004` stored. Response message contains "being processed" and "email".

**I5: Payment answered at 9.9 seconds is not marked pending** (AC4, boundary)
- Precondition: injected clock; gateway stub responds at 9 900 ms with success `TXN-TEST-005`.
- Action: process payment.
- Expected: status `CONFIRMED`, not `PENDING`. Confirmation response includes `TXN-TEST-005`.

### E2E tests (Playwright, `tests/e2e/`)

**E1: Browser checkout shows confirmation with reference** (AC1)
- Precondition: app running against gateway sandbox; basket with one item.
- Action: enter sandbox PAN, CVV and expiry in the hosted fields; click the pay button.
- Expected: confirmation screen is visible and shows a non-empty transaction reference.

**E2: Invalid card blocked in browser before any card data leaves the page** (AC3)
- Precondition: network request capture enabled.
- Action: enter `4111111111111112` in the hosted card number field; click the pay button.
- Expected: field-level error appears next to the card number field. No outbound request to the payment endpoint contains the digits `4111111111111112`. No `input` element in app-owned DOM has a name or id matching `pan`, `card_number` or `cvv`.

### NFR tests

Each NFR test asserts only its stated observable outcome. AC-level assertions are kept in the AC tests (EXP-007).

**NFR-SEC-1a: Card data absent from application logs**
- Precondition: integration run (I1, I4) with log capture on.
- Expected: captured log output contains neither `4111111111111111` nor `123` in a card-value context, nor the expiry value used in the test.

**NFR-SEC-1b: Card data absent from the whole database**
- Precondition: all integration tests have run.
- Expected: a full text dump of all test-schema tables contains none of the sandbox PAN, CVV or expiry values.

**NFR-SEC-1c: Card data not sent outside the gateway boundary**
- Precondition: outbound HTTP capture on during I1.
- Expected: every outbound request to a host other than the gateway sandbox host contains none of the sandbox PAN, CVV or expiry values.

### Gap table

| ID | AC | Gap type | Description | Handling | Owner / action |
|---|---|---|---|---|---|
| GAP-1 | AC4 | Environment-dependent | A real 10 s gateway timeout cannot be reliably produced in the sandbox. | Covered by I4 and I5 with injected clock. Manual 🔴 Scenario 4 for smoke testing. | QA: confirm whether the sandbox supports artificial latency. If not, Scenario 4 is manual-only and must not be skipped. |
| DEP-1 | All | Dependency | Gateway sandbox credentials must be available to the test environment. | Blocks E1, E2 and I1 running against the real sandbox. Unit and stubbed tests are unaffected. | Platform team. Log in /decisions as DEPENDENCY. |

**Not covered by this story's ACs (flag to story owner):** Declined card responses from the gateway have no AC. The coding agent must not invent behaviour for them. Raise as a story gap or RISK-ACCEPT.

---

## Output 2: AC verification script

**Save to:** `artefacts/checkout-payment-flow/verification-scripts/chk-2-1-process-card-payment-verification.md`

**Purpose:** Pre-code sign-off, post-merge smoke test, and delivery review. Scenarios marked 🔴 must not be skipped.

### Setup (for anyone unfamiliar with the system)

1. You need access to the test environment with the card payment sandbox connected. Ask the platform team if you do not have this.
2. Put one item in the test basket.
3. Test card details (these are sandbox test cards, not real cards):
   - Card number: `4111111111111111`
   - Security code (CVV): `123`
   - Expiry: any date in the future, for example `12/30`
4. Invalid test card number: `4111111111111112`

**Starting the app locally (if you need to).** The start command has not been confirmed for this repo. Check the README before running this. If the app does not load `.env` itself, use the matching line for your shell:

```powershell
# PowerShell
Get-Content .env | Where-Object { $_ -notmatch '^#' -and $_ -ne '' } | ForEach-Object { $k,$v = $_ -split '=',2; Set-Item "env:$k" $v }
<server-start-command>
```

```bash
# bash/zsh
export $(grep -v '^#' .env | xargs) && <server-start-command>
```

**Reset between scenarios:** Empty the basket, then add one item again.

### Scenario 1: Pay with a valid card (AC1)

1. Add one item to the basket and go to checkout.
2. Enter card number `4111111111111111`, security code `123`, and any future expiry.
3. Click **Pay**.

**Expected:** A confirmation screen appears. It shows a transaction reference, which is a short code from the payment provider.
**Negative check:** If you stay on the payment form, see an error, or see no reference, this scenario fails.

### Scenario 2: No card details stored after purchase (AC2, NFR-SEC-1)

1. Complete Scenario 1.
2. Ask the developer to run `npm test` and report the result for the tests named "stored payment record holds no card data" and "card data absent from whole database".

**Expected:** Both tests pass. You can also ask the developer to show the stored payment record. It must not contain the card number, security code or expiry.
**Negative check:** Any record showing `4111111111111111`, `123` or the expiry date fails this scenario.

### Scenario 3: Invalid card number is blocked (AC3)

1. Add an item and go to checkout.
2. Enter card number `4111111111111112`, security code `123`, and any future expiry.
3. Click **Pay**.

**Expected:** An error message appears directly under the card number field. The payment does not proceed.
**Negative check:** If the confirmation screen appears, or no error appears under the card number field, this scenario fails.
**Network check (optional):** Open the browser's developer tools, Network tab. Click **Pay** again. No request should include the digits `4111111111111112`.

### 🔴 Scenario 4: Slow payment is marked as processing (AC4). Do not skip.

**Note:** This scenario needs the sandbox to delay its reply by more than 10 seconds. If the sandbox cannot do this, the scenario cannot be completed. Record it as blocked and do not sign off the story.

1. Ask the platform team to enable the sandbox delay for test card `4111111111111111`. The delay must be longer than 10 seconds.
2. Add an item and go to checkout.
3. Enter the test card details and click **Pay**.
4. Wait at least 15 seconds without refreshing.

**Expected:** The customer sees a message saying the payment is being processed and that they will receive an email confirmation. The exact wording must match the agreed copy: `[insert approved wording from design]`. The transaction reference is recorded.
**Negative check:** If the customer sees a confirmation screen with a reference straight away, or sees a failure message, this scenario fails.

### Sign-off

| Scenario | Result (pass / fail / blocked) | Name | Date |
|---|---|---|---|
| 1 (AC1) | | | |
| 2 (AC2) | | | |
| 3 (AC3) | | | |
| 4 (AC4) 🔴 | | | |

**Verification commands** (confirm the runner before use):
- Automated suite: `npm test`
- Browser tests: `npx playwright test tests/e2e/checkout-payment.spec.js`

---

## Completion summary

**Test plan complete for Process card payment at checkout ✅ (not yet saved)**

- Technical test plan: `artefacts/checkout-payment-flow/test-plans/chk-2-1-process-card-payment-test-plan.md`
- 5 unit | 5 integration | 2 E2E | 3 NFR tests = **15 automated** | 4 ACs covered
- ⚠️ 1 gap (GAP-1, AC4 timing), covered by I4/I5 plus manual 🔴 Scenario 4
- ⚠️ 1 dependency (DEP-1, gateway sandbox credentials)
- Verification script: `artefacts/checkout-payment-flow/verification-scripts/chk-2-1-process-card-payment-verification.md`
- 4 scenarios (1 🔴 manual gap scenario)
- Test data: ⚠️ dependency DEP-1 (sandbox credentials)

**Recommended next step:** Give the verification script to a domain expert to confirm the described behaviour, especially the wording in Scenario 4. Flag the decline-path gap to the story owner.

**Ready for /definition-of-ready?** Not yet. Resolve DEP-1 first, and confirm whether the sandbox supports artificial latency (GAP-1).

---

## State updates to save manually

**`.github/pipeline-state.json`** (story CHK-2.1). Update these fields:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now, ISO 8601>",
  "testPlan": {
    "status": "written",
    "totalTests": 15,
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

**Timing record** (`.github/pipeline-timings.jsonl`, via `appendTimingRecord`). I do not have a reliable start time for this run, so `startedAt` must be filled in by whoever saves this:

```json
{"skill":"test-plan","featureSlug":"checkout-payment-flow","storySlug":"chk-2-1-process-card-payment","stage":"test-plan","startedAt":"<ISO 8601 start time, not available to this run>"}
```

**Capture log** (`workspace/capture-log.md`, source: agent-auto):

- Test-design choice: AC4 timing covered by injected-clock integration tests (I4, I5). Real 10 s timeout is manual 🔴 Scenario 4 because the sandbox latency cannot be confirmed (GAP-1).
- Test-design choice: Declines are not covered by any AC. Flagged for story owner, not tested.
- Test-design choice: NFR-SEC-1 tests assert absence of card values only. Gateway-called assertions were kept in the AC tests (EXP-007).

**Pipeline state updated: ❌ not written. These updates must be saved manually before the pipeline advances.**