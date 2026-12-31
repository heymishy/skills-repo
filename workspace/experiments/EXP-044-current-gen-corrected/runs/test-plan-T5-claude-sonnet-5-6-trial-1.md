# Test plan: CHK-2.1, Process card payment at checkout

**Fix AC4 before coding starts, even though the review passed.** It says the transaction reference is recorded when the gateway times out, but AC1 says the reference comes *from* the gateway. With no response, there is no gateway reference to record.

I have planned AC4 around an **application-generated payment reference**, created and saved before the gateway call and sent with it. Confirm the gateway SDK supports this, then amend AC4.

**Choices made in place of your confirmation**

| Step | Choice |
|---|---|
| Story | CHK-2.1, 4 ACs, review run 1 PASS |
| Test stack | Option 1: repo setup (`npm test` → `node scripts/run-all-tests.js`, `assert`, Playwright) |
| Test data | Option 6, mixed: synthetic data, gateway sandbox, gateway stubs |
| Data provision | Option 1: tests create and clean up their own data |
| Hosted fields | Assumed available and used |
| AC4 reference | Testable only with the assumption above; AC rewrite recommended |

---

## Output 1: Technical test plan

`artefacts/2026-04-05-checkout-payment-flow/test-plans/chk-2.1-process-card-payment-at-checkout-test-plan.md`

### Test data strategy

- **Source:** synthetic baskets and customers, gateway sandbox for browser tests, in-process gateway stub for unit, integration and timeout tests.
- **PCI:** published sandbox test numbers only. No production data.
- **Valid cards:** Visa `4111111111111111` and Amex `378282246310005`, expiry `11/39`. Use CVV `737` for Visa and `9137` for Amex, subject to sandbox rules.
- **Invalid card:** `4111111111111112` (fails Luhn).
- **Owner:** tests set up and tear down their own data.

⚠️ **Prerequisites not yet confirmed:**
- Sandbox credentials are available locally and in CI.
- The sandbox or a stub can be made to not respond.
- The database can be queried from tests.

### Assumptions for the coding agent

- The gateway client, logger and timeout value can be injected.
- Payment statuses include `succeeded` and `pending`.
- Tests are plain Node scripts using `assert`. Check that `run-all-tests.js` picks up new files.
- Browser tests live in `tests/e2e/`. Check whether `npm test` runs them; if not, add them to CI.

### AC coverage

| AC | Unit | Integration | E2E | Manual scenario |
|---|---|---|---|---|
| AC1 successful payment | U1 | I1 | E1 | 1 |
| AC2 no card data in database | U2 | I2 | — | 2 |
| AC3 invalid card number | — | — | E2 | 3 |
| AC4 gateway timeout | U3, U4, U5 | I3 | E3 | 4 |

AC3 has no unit test because hosted fields do the validation inside the gateway's iframe. A test of an application-written Luhn function would not show what the customer experiences.

### Unit tests

| ID | Test | Precondition and action | Expected result | Edge |
|---|---|---|---|---|
| U1 (AC1) | returns gateway reference when payment succeeds | Stub returns `GW-TEST-001`; process payment | Gateway called once; result is `succeeded` with `GW-TEST-001` | No |
| U2 (AC2) | stores no card fields when gateway response echoes them | Stub response includes number, CVV and expiry; process payment | A payment record is saved with the reference, and contains none of the three values | Yes |
| U3 (AC4) | marks payment pending only when the timeout is reached | Stub never responds; controlled clock | Not timed out at 9,999 ms; `pending` at 10,000 ms | Yes |
| U4 (AC4) | uses a 10 second timeout by default | Load default configuration | Timeout equals 10,000 ms | No |
| U5 (AC4) | keeps the reconciliation reference on timeout | Stub captures the request, never responds | Pending record's application reference is non-empty and equals the one sent to the gateway | Yes |

### Integration tests

| ID | Seam | Action | Expected result |
|---|---|---|---|
| I1 (AC1) | checkout endpoint → payment service → database | Submit a basket with a sandbox payment token; stub succeeds | Success response includes the gateway reference; one `succeeded` row holds it |
| I2 (AC2) | payment service → database | Complete a payment, then query every column of every table written | Payment row exists; no card number, CVV or expiry value or field is populated |
| I3 (AC4) | checkout endpoint → gateway client → database | Submit with a non-responding stub and controlled clock | Pending response includes the application reference; one `pending` row holds the same reference |

### Browser tests (Playwright)

| ID | Action | Expected result |
|---|---|---|
| E1 (AC1) | Add items, go to checkout, enter the Visa test card in the hosted fields, confirm | Confirmation screen shows a non-empty reference matching the stored gateway reference |
| E2 (AC3) | Enter `4111111111111112` with valid expiry and CVV, attempt to submit | Error identifies the card number field; no charge or tokenise request reaches the gateway; no request to the application contains card data; no payment row is created |
| E3 (AC4) | Submit a valid payment with the gateway made to hang | Customer sees a message saying the payment is being processed and that email confirmation will follow; no success confirmation is shown |

None of these ACs depends on CSS layout or screen position. Playwright is used because hosted iframes need a real browser.

### NFR tests (NFR-SEC-1)

Run N1 to N3 across the success, timeout and gateway-error paths, with both test cards.

| ID | Test | Expected result |
|---|---|---|
| N1 | card data is absent from logs | Captured application logs contain no card number, CVV or expiry value |
| N2 | card data is absent from the database | No table holds any of the three values, including error or audit tables |
| N3 | card data does not leave the gateway boundary | No browser or server request to any destination other than the gateway contains any of the three values |

- **Avoiding false passes:** N1 to N3 would pass before anything is built. Each needs a setup guard showing the flow ran and evidence was captured (non-empty logs or request capture). A failed guard is a setup failure, not an NFR assertion. U2 and I2 require a saved row for the same reason.
- **Matching values:** check expiry as `11/39`, `1139`, `11/2039` and `2039-11`. Match CVV as a whole value or a CVV-named field, because short digit strings can occur by chance inside IDs and timestamps.

### Gaps

| Gap | Type | Handling |
|---|---|---|
| AC4 reference cannot come from a gateway that has not responded | AC defect | Rewrite AC4; U5 and I3 rely on the assumption until then |
| AC4 promises an email, but no AC requires one to be sent | Missing requirement | Manual scenario 5; confirm which story delivers it |
| A late gateway response, or a customer retrying while pending, is not specified (double charge risk) | Missing requirement | Raise in /decisions; no test written |
| Architecture allows "tokenised or direct" card data; direct handling would put card data on the server | Constraint ambiguity | Confirm hosted fields; otherwise revisit AC3, N3 and PCI scope |
| Gateway-side storage and logging | External | Out of scope for these tests |

---

## Output 2: AC verification script

`artefacts/2026-04-05-checkout-payment-flow/verification-scripts/chk-2.1-process-card-payment-at-checkout-verification.md`

### Setup

- Use the test version of the shop, connected to the payment provider's test system. **Never use a real card.**
- Ask a developer to start it for you. The start command and settings for this repository still need to be added here.
- Automated checks are run with `npm test`.
- For scenarios 2 and 6, you need a developer to show you the stored records and system logs.
- Start each scenario with a new basket containing one item.

The story does not give exact message wording, so check the meaning and note the wording you see.

### Scenario 1: Paying successfully (AC1)
1. Go to checkout.
2. Type card number `4111111111111111`, expiry `11/39`, security code `737`.
3. Click the button that confirms payment.

**Expected:** a confirmation screen appears with a transaction reference. You stay within the shop.

### Scenario 2: Card details are not kept (AC2)
1. After scenario 1, ask the developer to show everything saved for that payment.

**Expected:** the payment and its reference are there. The card number, security code and expiry date are not.

### Scenario 3: Mistyped card number (AC3)
1. Type card number `4111111111111112`, expiry `11/39`, security code `737`.
2. Try to confirm payment.

**Expected:** an error appears at the card number field. No confirmation screen appears, and no payment is recorded.

### Scenario 4: Payment provider is slow (AC4)
1. Ask the developer to make the test payment provider stop responding.
2. Pay with the card from scenario 1 and wait about 10 seconds.

**Expected:** a message says your payment is being processed and you will receive email confirmation. The developer can show a payment marked as pending, with a reference.

**Broken behaviour:** the page keeps spinning, shows success, or invites you to pay again.

Ask the developer to restore the payment provider afterwards.

### Scenario 5: The promised email (known gap)
1. After scenario 4, check the test email inbox.

**Expected:** record whether an email arrives and when. This story does not yet require it, so agree who owns it before release.

### Scenario 6: Card details are not in the logs (security)
1. After scenarios 1 and 4, ask the developer to search the logs for the card number, expiry date and security code.

**Expected:** none of them appear.

---

## Summary

**14 tests:** 5 unit, 3 integration, 3 browser and 3 security, covering all 4 ACs. There are 6 manual scenarios.

**Next step:** amend AC4 and have a domain expert check the script, then run /definition-of-ready.

### Records still to be written

I can't write files here, so **pipeline state has not been updated** and no timing record was added. Save the two documents above, then apply these fields to CHK-2.1 in `.github/pipeline-state.json`, filling in the time:

```json
{
  "stage": "test-plan",
  "updatedAt": "<time of save>",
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

The `green` value follows the skill's rule; it does not mean the AC4 problem is resolved.

Add to `workspace/capture-log.md`:

> (source: agent-auto) CHK-2.1: AC4 assumes a gateway reference that cannot exist on timeout; planned around an application-generated reference. Browser tests chosen for AC3 because of hosted iframes. Email delivery, late responses and retries are unspecified.