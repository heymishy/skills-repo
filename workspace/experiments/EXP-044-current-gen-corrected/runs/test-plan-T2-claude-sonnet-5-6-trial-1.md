# Test plan: SEC-1.2, session expiry after 30 minutes of inactivity

## ⚠️ Fix AC3 before coding starts

The entry conditions are met (review PASS, three Given/When/Then ACs), so I've written the plan. However, the review recorded no findings, and I see two security holes in AC3 as written:

1. **Another user could retrieve the form data.** AC3 doesn't say that only the original user can redeem the resume token. On a shared device, which is the risk this story addresses, the next person could sign in and recover the previous user's data.
2. **Unknown tokens aren't distinguished from expired ones.** AC1 removes the token from the session store, so the server can't tell an expired session from a made-up token. Anyone could then write data into Redis, and there would be no owner to bind it to.

**Suggested addition to AC3:** "Form data is preserved only for a token the server recognises as recently expired, and can be retrieved only once, by the same user after re-authentication."

This needs a short-lived expired-session marker (token hash and user ID) that cannot authenticate requests. I've written tests P1 and P2 for it, marked as proposed and not counted as AC coverage. **I recommend amending AC3 and re-running /review before /definition-of-ready.**

## Choices made (no reply possible)

| Step | Choice |
|---|---|
| Story | SEC-1.2 |
| Test context | Option 1, repo setup: `npm test` → `node scripts/run-all-tests.js`, plain Node `assert`. Taken from your description; I haven't read `package.json`. |
| Test data | Option 6, mixed: synthetic objects plus seeded Redis, self-contained setup and teardown |
| Untestable ACs | None |
| Browser layout check | No AC depends on layout, so no E2E test is required |

---

## Output 1: Technical test plan

`artefacts/2026-03-10-session-security-hardening/test-plans/sec-1.2-session-idle-expiry-test-plan.md`

### Test data strategy

- **Data:** fake user IDs (`user-test-001`), fake tokens (`tok-test-…`) and dummy form fields. No real credentials.
- **Unit tests:** in-memory fake store and injected clock.
- **Integration and NFR tests:** Redis test container, flushed between tests.
- **PCI and sensitivity:** test data is out of scope. In production, AC3 stores whatever the form contains, possibly passwords or personal data. The story should say which fields are excluded.
- **Availability:** self-generated. CI must be able to run a Redis container (not confirmed).

### Assumed test interface

The coding agent may rename these, keeping the behaviour:

- `createSessionService({ store, tempStore, clock })`
- `runExpiryCheck()`
- `recordActivity(token)`
- `startExpiryJob({ intervalMs })`
- an app factory that accepts the service

Expiry must be calculated from the injected clock, so that tests don't wait in real time.

### AC coverage

| AC | Unit | Integration | Manual scenario |
|---|---|---|---|
| AC1 | U1, U2, U3, U6 | I1 | 1 |
| AC2 | U4, U5 | I2 | 2 |
| AC3 | none | I3, I4, I5 | 3 |

### Unit tests (`tests/session-expiry.test.js`)

| ID | Test | Precondition → action | Expected result |
|---|---|---|---|
| U1 | Removes a session idle for exactly 30 minutes (edge) | Last activity T; clock T+30:00 → run check | `store.get(token)` returns `null` |
| U2 | Keeps a session idle for 29:59 (edge) | Last activity T; clock T+29:59 → run check | Session still present |
| U3 | Removes only expired sessions | One session idle 31 min, one idle 5 min → run check | First is `null`; second unchanged |
| U4 | Activity restarts the idle window | Created T; activity at T+20:00; clock T+49:59 → run check | Session present |
| U5 | Expires 30 minutes after the latest activity (edge) | As U4, clock T+50:00 → run check | Session is `null` |
| U6 | Job runs at the default and configured intervals | Fake timers → start with no interval, then with 5000 ms | Check called once at 60000 ms by default, and once at 5000 ms when configured |

### Integration tests (`tests/session-expiry.integration.test.js`)

| ID | Test | Action | Expected result |
|---|---|---|---|
| I1 | Expired token is rejected (AC1) | Seed session, advance 30 min, run check, request a protected route | Status 401 |
| I2 | Every action type resets the timer (AC2) | For each of page navigation, form submission and API call: act at T+20:00, run check at T+49:59, then inspect the store | Session present and `lastActivity` equals T+20:00 in all three cases |
| I3 | Expired form submission is preserved (AC3) | Expire session, then POST a form with multi-line and non-ASCII values | Status 401; body marks session expired and has a non-empty resume token; temp entry under that token equals the submitted data; TTL is above 0 and at most 300 s; the form action is **not** applied |
| I4 | Data is recovered after re-authentication (AC3) | After I3's setup, sign in as the same user and redeem the resume token | Status 200; data deep-equals what was submitted |
| I5 | Data is gone after 5 minutes (AC3, edge) | Using the in-memory temp store and injected clock, advance 300 s and redeem | No data returned; response is 404 or 410 |

### Proposed tests (pending the AC3 amendment)

| ID | Test | Expected result |
|---|---|---|
| P1 | A different user cannot redeem the resume token | Status 403 or 404; no form data in the response |
| P2 | A submission with a never-issued session token is not stored | Status 401; no resume token; temp store stays empty |

### NFR test (`tests/session-expiry.perf.test.js`)

**N1 (NFR-PERF-1):**
- **Setup:** one application instance and a Redis test container seeded with 10,000 sessions.
- **Action:** time `runExpiryCheck()` over at least 200 runs, restoring the seed data outside the timed section.
- **Profiles:** all sessions active, and 10% expired.
- **Assertion:** p99 is 200 ms or less for each profile. It asserts nothing else.

The NFR doesn't say what proportion of sessions are expired, so the 10% profile is my assumption. A Node timing script serves as the load tool here, because the job has no HTTP endpoint for k6 to call.

### TDD check

All tests should fail now, assuming none of this behaviour exists yet. U2 would pass against a job that does nothing, so it is only meaningful alongside U1. Confirm that `run-all-tests.js` picks up the three new files.

### Gaps

| Gap | Type | Handling |
|---|---|---|
| AC3 has no ownership or token-recognition rule | Specification | Amend AC3; P1 and P2 ready |
| Manual checks can't reasonably wait 30 minutes | Timing | Needs a test-environment setting for idle timeout and check interval. **This does not exist in the story and must be added.** |
| No screen or message is specified for session expiry or data recovery | Specification | Scenario 3 wording to be confirmed |

### Other questions for the story owner

- **Delay before the job runs:** with a 60-second interval, a session idle for just over 30 minutes can still be accepted, and that request would reset its timer. I recommend also checking idle time on every request.
- **Background requests:** AC2 counts any API call as activity. If the browser polls automatically, an unattended session may never expire.

---

## Output 2: AC verification script

`artefacts/2026-03-10-session-security-hardening/verification-scripts/sec-1.2-session-idle-expiry-verification.md`

**Setup**
- Use a test environment only, with two test accounts (A and B).
- Ask a developer to set the inactivity limit to **1 minute** and the expiry check to every **10 seconds**, and to start the application.
- Sign out and close the browser between scenarios.
- Automated checks: run `npm test`.

**Scenario 1: an idle session ends (AC1)**
1. Sign in as account A and open any page that requires sign-in.
2. Leave it untouched for 90 seconds.
3. Click a link to another protected page.

**Expected:** you are refused and asked to sign in again. No protected content appears. Seeing the page means the check has failed.

**Scenario 2: activity keeps you signed in (AC2)**
1. Sign in as account A.
2. Every 30 seconds, for 90 seconds, do one of these: click a link, submit a form, or use a button that saves or loads data.

**Expected:** you stay signed in throughout. Being asked to sign in means the check has failed.

**Scenario 3: your typing is not lost (AC3)**
1. Sign in as account A, open a form and type `Test note 123`. Don't submit.
2. Wait 90 seconds, then click the form's submit button.
3. Sign in again as account A and follow the option to recover your entry.

**Expected:** you are told your session expired, and after signing in you get back exactly `Test note 123`. The exact message and button names are still to be decided.

**Scenario 4: someone else cannot see your entry (proposed)**
1. Repeat steps 1 and 2 of Scenario 3.
2. On the same browser, sign in as account B and try to recover the entry.

**Expected:** `Test note 123` is never shown to account B.

---

## Status

**Plan:** 6 unit, 5 integration and 1 NFR test (12 in total), plus 2 proposed. All 3 ACs are covered. The script has 3 AC scenarios and 1 proposed scenario.

**Pipeline state not updated:** I can't write files here, so neither document is saved, and the timing record was not appended. Apply this to the story in `.github/pipeline-state.json` after saving the plan:

```json
{
  "stage": "test-plan",
  "updatedAt": "<time of save>",
  "testPlan": {
    "status": "written",
    "totalTests": 12,
    "passing": 0,
    "artefact": "artefacts/2026-03-10-session-security-hardening/test-plans/sec-1.2-session-idle-expiry-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The skill prescribes `health: "green"`, but the AC3 issue is still open.

**Entry for `workspace/capture-log.md`** (source: agent-auto): "SEC-1.2: no untestable ACs. Expiry tested with an injected clock. AC3 ownership and token-recognition gap raised; P1 and P2 held pending amendment."

**Next step:** amend AC3 and have a domain expert check the verification script, then run /definition-of-ready.