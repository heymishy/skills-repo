# Test plan: SEC-1.2, automatic session expiry after 30 minutes of inactivity

**Not saved:** I have no file access in this run, so nothing has been written to disk. Both documents and the pipeline state values are below, ready to save.

**Entry check:** passed (3 Given/When/Then ACs; review run 1 PASS, 0 HIGH).

**Options I took on your behalf**

| Step | Choice |
|---|---|
| Story | Yes, proceed with SEC-1.2 |
| Test context | Option 1, repo standard: `npm test` → `node scripts/run-all-tests.js`, plain Node scripts using `assert` |
| Test data | Option 1, synthetic and self-contained |
| Layout-dependent ACs | None found |
| Untestable ACs | None, but four specification gaps need decisions |

**Settle before `/definition-of-ready`:** GAP-1 (requests arriving between 30 minutes and the next check) and GAP-2 (who owns saved form data). Both affect the security outcome and the design.

---

## Output 1: Technical test plan

Save to: `artefacts/2026-03-10-session-security-hardening/test-plans/SEC-1.2-test-plan.md`

**Story:** SEC-1.2 | **Benefit metric:** BM-SEC-002 | **Status:** written, 0 of 19 passing

### Test data strategy

| Item | Approach |
|---|---|
| Source | Synthetic, created in setup and removed in teardown |
| Users | `user-test-a`, `user-test-b` |
| Tokens | Obvious fakes, e.g. `fake-session-0001` |
| Form data | `{ title: "Test title", notes: "Line 1\nLine 2 – é" }` |
| Time | Injected fake clock starting at `2026-01-01T00:00:00Z`; no real 30-minute waits |
| Unit store | In-memory fake adapter that uses the same fake clock for TTLs |
| Integration store | Redis test container where marked; otherwise the fake |
| NFR data | 10,000 seeded session records in real Redis |
| PCI/sensitivity | No real or sensitive data in tests. Production form content may be sensitive; see GAP-4 |
| Data gaps | None. The Redis test container must be available locally and in CI |

### Assumed test seams

These names are proposals. The coding agent may rename them but must keep the behaviour testable.

- `sessionService` accepts an injected store adapter and clock.
- `runExpiryCheck()` can be called directly, without waiting for the scheduler.
- `recordActivity(token)` resets the idle timer.
- `formResumeStore.save(data)` and `.retrieve(resumeToken)` handle preserved form data.

### AC coverage

| AC | Unit | Integration | Manual scenario | Gap |
|---|---|---|---|---|
| AC1 | U1–U5 | I1, I2 | 1 | GAP-1 |
| AC2 | U6, U7 | I3 | 2 | GAP-3 |
| AC3 | U8–U10 | I4–I8 | 3, 4, 5 | GAP-2, GAP-4 |
| NFR-PERF-1 | – | N1 | – | – |

No AC depends on CSS layout or rendered position. No Playwright test is planned because the story does not specify the session-expired or resume screens. HTTP integration tests cover the server behaviour, and Scenarios 3–5 cover the browser journey.

### Unit tests

**U1: expires a session idle for exactly 30 minutes** (AC1, edge)
- Precondition: session last active at T0; clock at T0 + 30:00
- Action: `runExpiryCheck()`
- Expected: store lookup for the token returns `null`

**U2: keeps a session idle for 29:59** (AC1, edge)
- Precondition: session last active at T0; clock at T0 + 29:59
- Action: `runExpiryCheck()`
- Expected: the session is still present with its original user ID

**U3: removes only idle sessions from a mixed store** (AC1)
- Precondition: sessions idle for 5, 29, 31 and 90 minutes
- Action: `runExpiryCheck()`
- Expected: the 5- and 29-minute sessions remain; the 31- and 90-minute sessions are gone

**U4: schedules the check every 60 seconds by default** (AC1, architecture constraint)
- Precondition: no interval configured; fake scheduler
- Action: start the job
- Expected: one job registered with an interval of 60,000 ms

**U5: uses the configured check interval** (AC1, architecture constraint)
- Precondition: interval configured as 15 seconds
- Action: start the job
- Expected: one job registered with an interval of 15,000 ms

**U6: resets the idle timer to 30 minutes from the action** (AC2)
- Precondition: session created at T0; `recordActivity` called at T0 + 20:00
- Action: run the check at T0 + 49:59, then at T0 + 50:00
- Expected: present after the first check, removed after the second

**U7: measures from the latest action without accumulating time** (AC2, edge)
- Precondition: actions at T0 + 1:00, T0 + 2:00 and T0 + 3:00
- Action: run the check at T0 + 32:59, then at T0 + 33:00
- Expected: present after the first check, removed after the second

**U8: saves form data with a five-minute TTL and returns a resume token** (AC3)
- Precondition: empty store
- Action: `save(formData)`
- Expected: non-empty string token; adapter called with a key containing that token, the form data and a 300-second TTL

**U9: makes form data unavailable at five minutes** (AC3, edge)
- Precondition: form data saved at T0
- Action: `retrieve(token)` at T0 + 4:59, then at T0 + 5:00
- Expected: the original data first, then `null`

**U10: keeps two saved submissions separate** (AC3, edge)
- Precondition: two different payloads saved
- Action: retrieve each by its own token
- Expected: tokens differ; each returns only its own payload

### Integration tests

**I1: rejects every request type after expiry** (AC1; HTTP layer → session service)
- Precondition: authenticated session idle for 30 minutes; check has run
- Action: send a page GET, a form POST and an API call with the old token
- Expected: all three return 401; the token is still absent from the store afterwards

**I2: removes the token from real Redis** (AC1; session service → Redis container)
- Precondition: one session idle for 31 minutes and one for 5 minutes
- Action: `runExpiryCheck()`
- Expected: the idle session's key does not exist; the other key does

**I3: resets the timer for each action type** (AC2; HTTP layer → session service)
- Precondition: three separate sessions created at T0
- Action: at T0 + 20:00, send navigation on one, a form submission on another and an API call on the third. Run the check at T0 + 49:59 and T0 + 50:00
- Expected: all three present after the first check and removed after the second

**I4: preserves a form submitted after expiry** (AC3; HTTP layer → form store)
- Precondition: session expired by the check
- Action: POST the synthetic form with the expired token
- Expected: 401; body identifies session expiry and contains a non-empty resume token; stored data deep-equals the submission

**I5: returns the form after re-authentication** (AC3; login → form store)
- Precondition: I4 state; the same user logs in and receives a new session
- Action: request the saved form with the new session and resume token
- Expected: success response; returned data deep-equals the submission, including the line break and accented character

**I6: applies the TTL in real Redis** (AC3; form store → Redis container)
- Precondition: empty Redis container
- Action: save a form and immediately read the key's TTL
- Expected: TTL is greater than 290 and at most 300 seconds

**I7: refuses retrieval without re-authentication** (AC3, security edge)
- Precondition: I4 state
- Action: request the saved form using the resume token and the expired session token
- Expected: 401; no submitted values in the response

**I8: refuses retrieval by a different user** (AC3, security edge)
- Precondition: `user-test-a` submitted the form; `user-test-b` is logged in
- Action: `user-test-b` requests the form using A's resume token
- Expected: non-2xx response; no submitted values in the response
- Note: derived from "the user can… retrieve *their* data". Confirm through GAP-2.

### NFR test

**N1: completes the expiry check within 200 ms at p99** (NFR-PERF-1)
- **Tool:** Node load harness using `perf_hooks`. k6 and Artillery mainly drive HTTP traffic, while this is a background job with no specified endpoint.
- **Precondition:** one application process and real Redis, not the in-memory fake. Seed 10,000 sessions, 100 of them due to expire so the timing includes removal work. Abort as an invalid run if the seeded count is not 10,000.
- **Action:** 50 warm-up checks, then 1,000 measured checks. Restore the 100 expired sessions between runs, outside the timed section.
- **Measurement:** start to completion of `runExpiryCheck()`; p99 is the 990th of 1,000 sorted durations.
- **Expected:** p99 ≤ 200 ms. This is the only assertion.
- **Environment:** record CPU, memory, Redis version and Redis location with the result. Use a consistent host, because shared CI runners can distort p99.

### Gap table

| Gap | AC | Type | Issue | Recommended handling |
|---|---|---|---|---|
| GAP-1 | AC1/AC2 | Specification | With a 60-second check interval, a request at 30:30 may arrive before the check. AC2 read literally would revive the idle session. | Enforce the limit on each request as well as in the job. Amend the AC, then add a test for a request at 30:01 with no check run. |
| GAP-2 | AC3 | Specification/security | AC1 removes the session, so the server may no longer know who submitted the form. That makes I8 difficult to satisfy and leaves handling of never-valid tokens undefined. | Keep a short-lived, non-authenticating record linking the expired token to its user. Bind the saved form to that user, and do not store forms for unknown tokens. |
| GAP-3 | AC2 | Specification | "API call" could include automatic background polling, which would keep an unattended session alive indefinitely. | Decide whether only user-initiated calls count. Add a polling test if polling is excluded. |
| GAP-4 | AC3 | Specification/security | Forms may contain passwords, card data or other sensitive fields. The story does not say whether these may be stored, or whether a resume token can be reused. | Define excluded fields and single- or multi-use behaviour. Add tests for both. |

**Owner for all four:** story owner, with security input. Resolve them in the story, or log each as RISK-ACCEPT in `/decisions`.

### TDD and execution notes

- All 19 tests should fail now because the feature is not implemented. If one passes, check whether session handling already exists and tighten the test.
- U2 could pass against a check that does nothing, so it is only meaningful alongside U1.
- Functional tests: `npm test`. Confirm that `scripts/run-all-tests.js` discovers the new files.
- Performance test, at the proposed path: `node tests/perf/session-expiry-p99.js`

---

## Output 2: AC verification script

Save to: `artefacts/2026-03-10-session-security-hardening/verification-scripts/SEC-1.2-verification.md`

# Check: automatic sign-out after inactivity

**What this does:** signs people out after 30 minutes without activity. If they were filling in a form, they can sign back in and recover it within 5 minutes.

**Use this script for:** agreeing the behaviour before coding, checking it after release to the test site, and demonstrating it.

### Setup

Ask a developer to provide:

1. The test site address, and confirmation that it is running.
2. Two test accounts, **User A** and **User B**.
3. A test site with the inactivity limit shortened to **1 minute** and the check running every **5 seconds**. If the limit cannot be shortened, wait 31 minutes wherever the script says 75 seconds.
4. The name of a form with at least two text boxes.
5. The exact sign-out message and form recovery steps. **The story does not define these, so agree them before coding.**

Agreed sign-out message: "______________________"

Do not use real personal details or passwords. Close other tabs showing the site.

**Reset before each scenario:** close all private windows, open a new one, and sign in as User A.

### Scenario 1: An inactive person is signed out (AC1)

1. Sign in as User A.
2. Leave the page untouched for 75 seconds.
3. Click any menu link.

**Expected:** you are asked to sign in again, and the agreed message appears. The page you clicked does not open.

**Something is wrong if:** the page opens normally, or pressing Refresh lets you back in.

☐ Pass ☐ Fail

### Scenario 2: Activity keeps a person signed in (AC2)

1. Sign in as User A.
2. Wait 40 seconds, then click a menu link.
3. Wait another 40 seconds, then click a different menu link.

**Expected:** both pages open. You are still signed in, although more than 1 minute has passed since you first signed in.

**Something is wrong if:** you are asked to sign in at step 3.

*To check the other kinds of activity, repeat this scenario and submit a form at step 2 instead of clicking a link.*

☐ Pass ☐ Fail

### Scenario 3: An unsaved form can be recovered (AC3)

1. Sign in as User A and open the agreed form.
2. Type `Test title` in the first box and `My unsaved notes` in the second.
3. Leave the page untouched for 75 seconds.
4. Submit the form.
5. Sign in again as User A and follow the agreed recovery steps.

**Expected:** after step 4, the agreed message appears. After step 5, the form shows `Test title` and `My unsaved notes` exactly as typed.

**Something is wrong if:** either box is empty or changed.

☐ Pass ☐ Fail

### Scenario 4: Recovery stops after 5 minutes (AC3, edge case)

1. Repeat steps 1–4 of Scenario 3.
2. Wait 6 minutes. You can leave the computer during this time.
3. Sign in as User A and follow the recovery steps.

**Expected:** you can sign in, but the typed text is no longer available.

**Something is wrong if:** `Test title` or `My unsaved notes` appears.

☐ Pass ☐ Fail

### Scenario 5: Another person cannot recover the form (AC3, GAP-2)

1. Repeat steps 1–4 of Scenario 3.
2. In the same window, sign in as **User B**.
3. Follow the recovery steps.

**Expected:** User B does not see `Test title` or `My unsaved notes`.

**Something is wrong if:** any of User A's text appears.

☐ Pass ☐ Fail

### Questions to agree before coding

1. **GAP-1:** if someone returns just after 30 minutes, before the regular check has run, should they be signed out? *Recommended: yes.*
2. **GAP-2:** should only the person who filled in the form be able to recover it? *Recommended: yes.*
3. **GAP-3:** should a page that refreshes itself count as activity? *Recommended: no.*
4. **GAP-4:** which details must never be saved, and can a form be recovered more than once? *Recommended: never save passwords or card details; allow one recovery.*

### One full-length check

Before release, repeat Scenario 1 once with the real settings: leave the site for 31 minutes, then click a menu link. You should be asked to sign in.

**Checked by:** __________ **Date:** __________ **Result:** ☐ Pass ☐ Fail

---

## Pipeline state: not updated

Merge these fields into the SEC-1.2 entry in `.github/pipeline-state.json`, setting `updatedAt` when saving:

```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 time of save>",
  "testPlan": {
    "status": "written",
    "totalTests": 19,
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

The timing record was not appended either, as I had no clock reading for `startedAt`.

Entry for `workspace/capture-log.md` (source: agent-auto):

> SEC-1.2: four specification gaps raised at test-plan (request-time expiry, resume-data ownership, polling as activity, sensitive form fields). NFR-PERF-1 uses a Node harness against real Redis because the expiry check is not an HTTP endpoint.

---

## Completion summary

**Test plan drafted for SEC-1.2:** 10 unit, 8 integration and 1 NFR test, covering all 3 ACs. The verification script has 5 scenarios, including 2 edge cases.

**Next step:** have the story owner and a security reviewer answer the four questions in the verification script. Update the ACs and affected tests, then run `/definition-of-ready`.