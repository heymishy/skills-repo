I can't read or write files in this run, so I've written both artefacts below in full. Save each to the path shown, and apply the pipeline state update and capture-log entry yourself. Where the skill asks for confirmation, I took the recommended option:

- **Story loaded (Step 1):** PAY-3.1, 4 ACs, review assumed PASS per the run instructions.
- **Test runner (Step 2):** I could not read `package.json`, so the runner is unconfirmed. Verification commands use the placeholder `<CONFIRMED_TEST_COMMAND>`. **Replace this from `package.json` `scripts.test` before running anything.**
- **Test data (Step 3):** Option 1, synthetic. No follow-up needed.
- **E2E / layout check (Step 3a):** No AC is layout-dependent, so no E2E tooling is required.
- **Untestable ACs (Step 4):** None flagged.
- **Feature slug:** `payment-notification-system`, taken from the discovery reference. Adjust if your folder differs.

---

## Output 1: Technical test plan

**Save to:** `artefacts/payment-notification-system/test-plans/PAY-3.1-test-plan.md`

### Story
PAY-3.1: Send payment confirmation email after successful transaction
Discovery: `2026-03-01-payment-notification-system` | Benefit metric: BM-PAY-001

### TDD status
All 15 tests must fail against the current codebase. No implementation exists, so none should pass. Any test that passes before implementation must be reported as mis-specified.

### Test data strategy
- **Source:** Synthetic. Generated in test setup and torn down after each test.
- **Payment objects:** Mock objects with fake transaction references (e.g. `TXN-TEST-0001`), fake merchant names, and fixed amounts and timestamps.
- **Email addresses:** Fake only (e.g. `[redacted-email]`).
- **PCI / PII:** Not in scope. No PAN, CVV, account numbers, or real customer data are used.
- **Ownership:** Self-contained. No shared data set required.
- **Email service:** The `EmailService` interface is replaced by a test double in every unit and integration test. No real SMTP calls. Test doubles provide:
  - `send()` success
  - `send()` rejection
  - `send()` timeout
  - delayed `send()` (10 s) for the non-blocking test

### AC coverage

| AC | Summary | Unit | Integration | NFR | Manual (script) |
|----|---------|------|-------------|-----|-----------------|
| AC1 | Success sends email to registered address within 30 s | U1, U2, U3 | I1 | — | S1, S2 |
| AC2 | Failure sends no email; failure recorded in audit log | U4, U5 | I4 | — | S3 |
| AC3 | Email body has reference, amount, merchant, date/time | U6, U7 | I1 | — | S4 |
| AC4 | Email outage does not fail payment; failure logged; retry queued | U8, U9, U10, U11 | I2, I3 | — | S5, S6 |

Every AC has at least one automated test.

### NFR tests
None. The story states "None for this story," so no NFR tests are written.

### Unit tests

| ID | Test name | AC | Precondition | Action | Expected result | Edge |
|----|-----------|----|--------------|--------|-----------------|------|
| U1 | sends confirmation email when transaction status is success | AC1 | Mock payment with status `SUCCESS`; email double records calls | Call payment completion handler | Email double called exactly once | |
| U2 | addresses confirmation email to the customer's registered address | AC1 | Mock customer with registered `[redacted-email]` | Complete successful payment | Recorded `to` equals registered address | |
| U3 | dispatches confirmation within 30 s of completion | AC1 | Fake timers; email double records invocation time | Complete payment; advance clock 30 000 ms | Send invoked at or before 30 000 ms after completion | |
| U4 | does not send confirmation when transaction status is failed | AC2 | Mock payment with status `FAILED` | Call payment completion handler | Email double called zero times | |
| U5 | records failed transaction in audit log with reference and status | AC2 | Mock payment `FAILED`; audit double | Call payment completion handler | Audit double has one entry with reference `TXN-TEST-*` and status `FAILED` | |
| U6 | includes reference, amount with currency, merchant name and date-time in email body | AC3 | Mock payment: ref `TXN-TEST-0002`, amount `12.50 NZD`, merchant `Test Merchant Ltd`, timestamp fixed | Build and send confirmation | Body contains all four values exactly as given | Amount formatting |
| U7 | uses transaction timestamp, not send time, for date-time in body | AC3 | Transaction timestamp fixed in past; clock set to later | Send confirmation | Body date-time equals transaction timestamp | Timing edge |
| U8 | completes payment successfully when email service rejects | AC4 | Email double rejects with `ServiceUnavailable` | Call payment completion handler | Payment result is success; no exception propagates | |
| U9 | logs email delivery failure with transaction reference | AC4 | Email double rejects; logger double | Call payment completion handler | Logger receives error entry containing `TXN-TEST-*` | |
| U10 | enqueues failed confirmation for retry | AC4 | Email double rejects; retry queue double | Call payment completion handler | Retry queue has one item referencing `TXN-TEST-*` | |
| U11 | treats email send timeout as delivery failure | AC4 | Email double never resolves; timeout set | Advance clock past timeout | Failure logged and item enqueued as in U9–U10; payment still success | Timeout edge |

### Integration tests

| ID | Test name | AC | Seam | Expected result |
|----|-----------|----|------|-----------------|
| I1 | payment service passes full confirmation payload through EmailService adapter | AC1, AC3 | Payment service → `EmailService` interface | Adapter receives one call with recipient, reference, amount, merchant and timestamp |
| I2 | payment response returns before email dispatch resolves | Architecture (fire-and-forget) | Payment service → async dispatcher | Response returns while double's 10 s delayed send is still pending |
| I3 | retry worker delivers queued confirmation once service recovers and removes queue item | AC4 | Retry queue → worker → `EmailService` | Email double succeeds on retry; exactly one delivery; queue item removed |
| I4 | failed transaction is persisted to audit store | AC2 | Payment service → audit store | Audit store contains one record for the reference with status `FAILED` and no email-sent flag |

### Gap table

| Gap | Type | Handling | Owner / action |
|-----|------|----------|----------------|
| Behaviour when customer has no registered email is not specified in the story | Specification ambiguity | Not tested. Raise with BA before coding. | BA to confirm expected behaviour |
| Real delivery latency under production load cannot be measured by unit or integration tests | Environment-dependent | Manual staging check (S2) | QA on staging |
| Email outage cannot be induced in staging without ops support | Environment-dependent | Manual scenario S5 / S6 with ops toggle | Ops to provide a toggle or agreed procedure |

No CSS-layout-dependent gaps.

---

## Output 2: AC verification script

**Save to:** `artefacts/payment-notification-system/verification-scripts/PAY-3.1-verification.md`

### Purpose
Plain-language checks for the payment confirmation email. Use before coding (sign-off on described behaviour), after merge (smoke test), and in delivery review.

### Setup
1. Use the staging environment. Do not use real customer accounts.
2. Create a test customer with the registered email `[redacted-email]`.
3. Automated checks: run `<CONFIRMED_TEST_COMMAND>` from the repository root. Replace this placeholder with the test command from `package.json` before use.
4. Ask ops to confirm how the email service can be switched off in staging (needed for S5 and S6).

### Scenarios

**S1 — Successful payment sends a confirmation email (AC1)**
1. Make a successful test payment of 12.50 NZD to Test Merchant Ltd using the test customer.
2. Check the inbox for `[redacted-email]`.
3. **Expected:** One email arrives with the subject and body described in S4.
4. **Negative check:** No second email arrives.

**S2 — Email arrives within 30 seconds (AC1)**
1. Note the time shown on the successful payment confirmation screen.
2. Watch the inbox for the email.
3. **Expected:** Email arrives within 30 seconds of that time.
4. **Negative check:** Email arrives after 30 seconds, or does not arrive — report as a failure.

**S3 — Failed payment sends no email and is audited (AC2)**
1. Make a payment that is declined (use the staging decline test card supplied by the payment provider).
2. Check the inbox for the test customer.
3. **Expected:** No confirmation email arrives.
4. Ask a developer or check the audit log for the declined reference.
5. **Expected:** Audit log shows the reference with status `FAILED`.

**S4 — Email contains the required details (AC3)**
1. Open the email from S1.
2. **Expected:** The body shows:
   - the transaction reference (starts with `TXN-`)
   - the amount `12.50 NZD`
   - the merchant name `Test Merchant Ltd`
   - the date and time of the payment, matching the confirmation screen
3. **Negative check:** The date and time are not the time you opened the email.

**S5 — Email outage does not fail the payment (AC4) — 🔴 manual-only gap**
1. Ask ops to switch off the email service in staging.
2. Make a successful test payment.
3. **Expected:** The payment confirmation screen still shows success.
4. **Expected:** No email arrives while the service is off.
5. Ask a developer to confirm a log entry exists for this reference with an email delivery failure.
6. **Negative check:** The payment screen shows an error or the payment does not complete — report as a failure.

**S6 — Queued email is sent after recovery (AC4) — 🔴 manual-only gap**
1. Continue from S5. Ask ops to switch the email service back on.
2. Wait for the retry window agreed with the team.
3. **Expected:** The confirmation email for the S5 payment arrives once.
4. **Negative check:** No duplicate email arrives.

### Reset between scenarios
Each successful payment in S1, S2 and S4 is independent. Use a new test payment for each. Do not reuse S5's reference for S6 unless S6 is being run directly after S5.

### Edge cases
- Customer with no registered email: behaviour is unspecified. Not scripted. Pending BA confirmation.
- Slow or hung email provider: covered in automated test U11. Not scripted manually.

---

## Pipeline state update

I could not write these files. Apply them to the project repository:

**`.github/pipeline-state.json`**, story PAY-3.1:
```json
{
  "stage": "test-plan",
  "updatedAt": "2026-12-31T00:00:00Z",
  "testPlan": {
    "status": "written",
    "totalTests": 15,
    "passing": 0,
    "artefact": "artefacts/payment-notification-system/test-plans/PAY-3.1-test-plan.md"
  },
  "acTotal": 4,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```
Replace `updatedAt` with the real current time.

**Timing record:** Append to `.github/pipeline-timings.jsonl` via `appendTimingRecord({skill: "test-plan", featureSlug: "payment-notification-system", storySlug: "PAY-3.1", stage: "test-plan", startedAt: <time you began this story>})`. I could not run this.

**Capture log** (`workspace/capture-log.md`, source: agent-auto):
- Untestable-gap decision: the no-registered-email case is unspecified and was left untested pending BA input.
- Test design: the email service is replaced by a test double in all automated tests. The 30-second requirement is tested with fake timers, with real latency covered manually in S2.

---

## Completion

**Test plan complete for Send payment confirmation email after successful transaction** (not verified: the test runner and state file still need your action)

- Technical plan: `artefacts/payment-notification-system/test-plans/PAY-3.1-test-plan.md`: 11 unit | 4 integration | 0 NFR tests | 4 of 4 ACs covered
- ⚠️ 3 gaps, handled as described in the gap table
- Verification script: `artefacts/payment-notification-system/verification-scripts/PAY-3.1-verification.md`: 6 scenarios | 2 edge cases noted | 2 manual gap scenarios (S5, S6)
- Test data: synthetic, ready

**Before running /definition-of-ready:**
1. Replace `<CONFIRMED_TEST_COMMAND>` with the test command from `package.json`.
2. Ask the BA to define behaviour when a customer has no registered email.
3. Ask ops how to switch off the email service in staging.
4. Show the verification script to a domain expert for sign-off before coding starts.