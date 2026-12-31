# Test plan: SEC-1.2, session expiry after 30 minutes of inactivity

The plan and verification script are complete below, but **nothing has been saved, run or updated**, because I have no file or command access in this run. Resolve two items before `/definition-of-ready`: **how saved form data is tied to its owner (D1)** and **the test runner (D2)**.

## Entry check and choices made

- **Entry conditions:** met. There are 3 Given/When/Then ACs. The review report wasn't included, so I assumed it exists and passed, as you instructed.
- **Stack:** option 1, the repo's configured stack. I couldn't read `package.json`, so commands use `[TEST_COMMAND]`.
- **Test data:** option 6, mixed. It is synthetic data with an in-memory fake for unit tests and a Redis test container for integration and NFR tests. Tests generate their own data.
- **Browser layout:** no AC depends on it, so no E2E tooling is required.
- **Untestable ACs:** none.

## Issues to resolve

| ID | Issue | Recommendation | Blocks DoR? |
|---|---|---|---|
| D1 | AC1 deletes the session, but AC3 needs to know who owned it. Without that, the server can't return the form data only to its owner, or tell an expired token from an invented one. | Keep a short-lived record outside the session store, mapping a hash of the expired token to the user ID. Don't store form data for unrecognised tokens. | **Yes** |
| D2 | The test runner is unconfirmed. | Read `scripts` in `package.json` and replace `[TEST_COMMAND]`. | **Yes** |
| D3 | The check runs every 60 seconds by default. A session idle for 30:30 may still work, and AC2 would then renew it. | Also enforce the 30-minute limit on each request, and amend AC1 to say so. Otherwise log a RISK-ACCEPT. | Decision needed |
| D4 | AC2 counts any API call as activity, so background polling could keep an unattended session alive indefinitely. | Exclude automatic requests from AC2, or confirm the app has none. | Decision needed |
| D5 | Submitted forms may contain passwords, card data or other sensitive fields, which AC3 would store in Redis. | Define which fields must never be saved. Confirm PCI scope. | Decision needed |
| D6 | AC3 doesn't say whether a resume token can be used more than once. | Make it single-use. No test asserts this yet. | No |

---

# Output 1: Technical test plan

**Save to:** `artefacts/2026-03-10-session-security-hardening/test-plans/SEC-1.2-test-plan.md`

**Story:** SEC-1.2 | **Benefit metric:** BM-SEC-002 | **Status:** written, not run

## Test data strategy

| Item | Approach |
|---|---|
| Source | Synthetic, generated in setup and removed in teardown |
| Users | `user-test-001`, `user-test-002` |
| Session tokens | `fake-session-<n>` |
| Form data | `{ "subject": "Test request", "notes": "Line one\nLine two – café" }` |
| Time | Injected clock starting at `T0 = 2026-01-01T00:00:00Z`; no real 30-minute waits |
| Unit store | In-memory fake implementing the session adapter |
| Integration and NFR store | Isolated Redis test container, flushed between tests |
| PCI and sensitivity | No real credentials, tokens or card data. Production form-data scope is open (D5). |
| Data gaps | None for automated tests. Manual checks need an aged-session helper (see gap table). |

Redis does not follow the injected clock, so tests check its TTLs directly.

**Names:** `sessionService`, `expiryJob` and `formRecovery` are placeholders. Map them to the repo's names without changing the assertions.

## AC coverage

| AC | Unit | Integration | NFR | Manual scenario |
|---|---|---|---|---|
| AC1 | U1, U2 | I1, I2 | – | 1 |
| AC2 | U3 | I3 | – | 2 |
| AC3 | U4, U5, U6 | I4, I5, I6, I7 | – | 3, 4, 5 |
| NFR-PERF-1 | – | – | N1 | – |

## Unit tests

**U1: removes session when idle for exactly 30 minutes** (AC1, edge case)
- **Precondition:** `fake-session-1` was last active at T0.
- **Action:** Set the clock to T0+30:00 and run `expiryJob` once.
- **Expected:** Looking up `fake-session-1` in the store returns no record.

**U2: removes only sessions that reached the limit** (AC1, edge case)
- **Precondition:** At check time, session A has been idle for 29:59 and session B for 30:00.
- **Action:** Run `expiryJob` once.
- **Expected:** A remains with its last-activity time unchanged. B is absent.

**U3: resets idle timer to 30 minutes from latest action** (AC2, edge case)
- **Precondition:** The session was last active at T0.
- **Action:** Record an action at T0+20:00. Run the job at T0+49:59, then at T0+50:00.
- **Expected:** The session is present after the first run and absent after the second.
- **TDD note:** Both assertions are needed. "Still present" alone would pass today if sessions never expire.

**U4: stores submitted form data with a 5-minute lifetime** (AC3)
- **Precondition:** An expired session belongs to `user-test-001`.
- **Action:** Call `formRecovery` to save the synthetic form.
- **Expected:** One write is made, keyed by the returned resume token, with identical form data and a TTL of 300 seconds.

**U5: issues a distinct resume token for each submission** (AC3, edge case)
- **Precondition:** An expired session belongs to `user-test-001`.
- **Action:** Save the same form twice.
- **Expected:** Two different non-empty tokens are returned, and neither contains the session token or user ID.

**U6: refuses to return form data to a different user** (AC3, edge case, depends on D1)
- **Precondition:** `user-test-001` owns the saved form.
- **Action:** Request it as `user-test-002` with the valid resume token.
- **Expected:** Retrieval is refused and the result contains no submitted values.

## Integration tests

**I1: returns 401 for a token after its session expires** (AC1)
- **Seam:** expiry job → Redis → authentication middleware
- **Precondition:** An authenticated request using the token returns 200.
- **Action:** Age the session to 30:00, run the job, then repeat the request.
- **Expected:** The session key is absent from Redis and the response status is 401.

**I2: runs expiry check on the configured schedule** (AC1)
- **Seam:** configuration → scheduler → expiry job
- **Precondition:** One session is past the limit.
- **Action:** Load the configuration without an override. Then start the scheduler with a 1-second interval, without calling the job directly.
- **Expected:** The default interval is 60 seconds. With the override, the expired session is removed within 3 seconds.

**I3: resets stored idle timer for every action type** (AC2, 3 parameterised cases)
- **Seam:** HTTP request → middleware → Redis
- **Precondition:** The session was last active at T0 and the clock is at T0+20:00.
- **Action:** Send (a) a page navigation, (b) a form submission and (c) an API call, each with a fresh session.
- **Expected:** In each case, the stored last-activity time is T0+20:00, or the equivalent expiry is T0+50:00.

**I4: returns resume token when an expired session submits a form** (AC3)
- **Seam:** authentication middleware → form recovery → Redis
- **Precondition:** The user's session was removed by the expiry job.
- **Action:** Submit the synthetic form with the expired token.
- **Expected:** The response is 401, identifies the session as expired and includes a non-empty resume token. Redis holds the exact form data under that token, with a TTL above 0 and no more than 300 seconds.

**I5: returns saved form data after the user signs in again** (AC3)
- **Seam:** login → new session → form recovery
- **Precondition:** `user-test-001` holds a resume token from an expired submission.
- **Action:** Sign in as `user-test-001` and retrieve the form.
- **Expected:** The returned data exactly equals the submitted data, including the line break and `é`.

**I6: returns no form data after the saved copy expires** (AC3, edge case)
- **Seam:** Redis TTL → form recovery
- **Precondition:** The form is saved and retrievable by its signed-in owner.
- **Action:** Shorten that key's TTL to 1 ms, wait until Redis reports it absent, then retrieve again.
- **Expected:** The response contains no submitted values. I4 separately verifies the 5-minute lifetime.

**I7: rejects form retrieval without signing in** (AC3, edge case)
- **Seam:** authentication middleware → form recovery
- **Precondition:** A valid resume token exists.
- **Action:** Request the form with the resume token but no authenticated session.
- **Expected:** The response is 401 and contains no submitted values.

## NFR tests

**N1: completes expiry check within 200 ms at p99** (NFR-PERF-1)
- **Precondition:** One application instance and a Redis container hold 10,000 synthetic session records. 9,000 are within the limit and 1,000 are past it, so the measurement includes deletion work.
- **Action:** Do 20 warm-up runs, then 500 measured runs. Restore the 10,000-record state before each run. Time only the expiry check, from start to completion.
- **Expected:** p99 duration is ≤ 200 ms.
- **Tooling:** k6, Artillery, JMeter or an equivalent harness. HTTP tools need a trigger available only in the test environment, and must record the job's own duration rather than HTTP round-trip time.
- **Scope:** Assert only the latency threshold. Removal is covered by AC1 tests.
- **Assumptions:** The 90/10 split and sample size are my choices, as the NFR specifies neither. Record the CPU, memory and Redis version, and run on consistent hardware.

## Gap table

| Gap | AC | Type | Handling |
|---|---|---|---|
| Behaviour between 30:00 and the next check | AC1/AC2 | Ambiguous requirement | D3; manual scenario 6 |
| Automatic requests extending a session | AC2 | Ambiguous requirement | D4; manual scenario 7 |
| Sensitive fields in saved forms | AC3 | Missing requirement | D5; manual scenario 8 |
| Resume token reuse | AC3 | Missing requirement | D6; manual scenario 9 |
| Aged-session helper for manual checks | AC1/AC3 | Test environment dependency | Development team to provide; must not be available in production |

There are no `CSS-layout-dependent` gaps.

## Expected initial state

All 14 tests should fail before implementation. If any passes, check whether the behaviour already exists or the test is too weak. Failures caused by a broken test setup don't count.

**Run command:** `[TEST_COMMAND]` (D2). Run N1 separately from the fast test suite.

---

# Output 2: AC verification script

**Save to:** `artefacts/2026-03-10-session-security-hardening/verification-scripts/SEC-1.2-verification.md`

## What this checks

People are signed out after 30 minutes without activity. If that happens while they are filling in a form, they can sign in again and recover their work.

**Use this script:** before coding, to agree the behaviour; after release to the test environment, to check it; and in delivery reviews, to demonstrate it.

## Setup

1. Open the **test** site, never the live site.
2. Get sign-in details for two made-up users, **User A** and **User B**.
3. Ask the development team for the "make this session look idle" helper. It avoids a 30-minute wait.
4. Ask which form to use, and for the exact names of its buttons and the session-expired message. The story doesn't specify them, so write them here:
   - Form: __________
   - Submit button: __________
   - Session-expired message: __________
   - How to recover a form: __________
5. Use made-up information only.

**Reset between scenarios:** sign out, close all private browser windows, open a new one, and sign in as User A.

## Scenario 1: An idle user is signed out (AC1)

1. Sign in as User A and open any page that requires sign-in.
2. Ask the helper to make the session look 30 minutes idle and run the expiry check.
3. Click a link to another page that requires sign-in.

**Expected:** The page's private content does not appear, and you must sign in again.
**Wrong if:** The page opens normally.

☐ Pass ☐ Fail

## Scenario 2: Activity restarts the 30 minutes (AC2)

1. Sign in as User A. Ask the helper to make the session look 20 minutes idle.
2. Click a link to another page.
3. Ask the helper to move time forward 29 minutes and run the expiry check. Click another link.
4. Ask the helper to make the session look 30 minutes idle since that last click and run the check. Click another link.

**Expected:** The page opens in step 3. In step 4, you must sign in again.
**Wrong if:** You are signed out in step 3 or still signed in after step 4.

Repeat, replacing the click in step 2 with submitting a form, then with an action that updates the page without opening a new one.

☐ Link ☐ Form ☐ Page update

## Scenario 3: An expired form can be recovered (AC3)

1. Sign in as User A and open the form. Type `Test request – café` in a text box, but do not submit it.
2. Ask the helper to make the session look 30 minutes idle and run the expiry check.
3. Press the submit button.
4. Sign in again as User A within 5 minutes and follow the recovery step noted in Setup.

**Expected:** After step 3, you see the session-expired message noted in Setup. After step 4, your text is exactly `Test request – café`.
**Wrong if:** The text is missing or changed.

☐ Pass ☐ Fail

## Scenario 4: Another person cannot recover the form (AC3)

1. Repeat steps 1 to 3 of Scenario 3.
2. Try to recover the form without signing in.
3. Sign in as **User B** and try to recover User A's form.

**Expected:** `Test request – café` does not appear in either attempt.
**Wrong if:** Any of User A's text is visible.

☐ Pass ☐ Fail

## Scenario 5: A saved form disappears after 5 minutes (AC3)

1. Repeat steps 1 to 3 of Scenario 3.
2. Ask the helper to make the saved form more than 5 minutes old.
3. Sign in as User A and try to recover it.

**Expected:** The saved text is no longer available.
**Wrong if:** `Test request – café` appears.

☐ Pass ☐ Fail

## Decisions to confirm

These scenarios cover behaviour the story leaves open. Agree the expected result before coding.

**Scenario 6: Clicking just after the 30-minute limit.** Make the session look 30 minutes and 30 seconds idle, but do **not** run the expiry check. Click a link.
**Recommended:** You must sign in again.
☐ Agreed ☐ Different: __________

**Scenario 7: A page left open that updates itself.** Open a self-updating page and don't touch it. Ask the helper to simulate 30 minutes passing with its automatic updates still happening, then run the expiry check. Click a link.
**Recommended:** You must sign in again. Mark "not applicable" if no pages update themselves.
☐ Agreed ☐ Different: __________ ☐ Not applicable

**Scenario 8: Sensitive information in a form.** Repeat Scenario 3 using a form with a password or card field, filled with made-up values.
**Recommended:** Ordinary answers return, but the password or card field is empty. Ask the development team to confirm its value was never saved.
☐ Agreed ☐ Different: __________ ☐ Not applicable

**Scenario 9: Recovering the same form twice.** Complete Scenario 3, then repeat the recovery step.
**Recommended:** The second attempt does not return the form.
☐ Agreed ☐ Different: __________

**Checked by:** __________ **Date:** __________ **Result:** ☐ Pass ☐ Fail

---

# Completion

**Test plan drafted for SEC-1.2:** 6 unit, 7 integration and 1 NFR test, covering 3 of 3 ACs. The verification script has 9 scenarios: 5 for the ACs and 4 for open decisions.

**Pipeline state: not updated.** Once both files are saved, apply this to the story in `.github/pipeline-state.json`, setting `updatedAt` to the time of writing:

```json
{
  "stage": "test-plan",
  "updatedAt": "[ISO 8601 time of write]",
  "testPlan": {
    "status": "written",
    "totalTests": 14,
    "passing": 0,
    "artefact": "artefacts/2026-03-10-session-security-hardening/test-plans/SEC-1.2-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

`health: "green"` is the skill's required value and does not mean D1 and D2 are resolved. The timing record and `workspace/capture-log.md` entry were also not written. I had no clock reading for `startedAt`, so I haven't supplied one.

**Next step:** resolve D1 and D2, decide D3 to D5, and have a domain expert review the verification script. Then run `/definition-of-ready`.