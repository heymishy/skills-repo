# Test plan run: SEC-1.2, Automatically invalidate user session after 30 minutes of inactivity

## Run notes

I can't read or write files in this environment, so the outputs are below as text, and the state and capture-log updates are listed for you to apply.

**Decisions taken (non-interactive run):**
- **Entry conditions:** Assumed the story artefact exists with 3 ACs and that review passed, as you stated.
- **Step 2, test context:** I could not read `package.json`, so I did not confirm the test runner. I have not assumed one. Commands below use the placeholder `<confirmed-runner>`. **Confirm this before the coding agent runs anything.**
- **Step 3, test data:** Option 6 (mixed). Synthetic data for unit tests, a Redis test container for integration tests, and a synthetic seeded load for NFR-PERF-1. Self-contained setup and teardown. No PCI scope, no real credentials.
- **Step 3a, E2E detection:** No AC is CSS-layout-dependent. No E2E tooling is required.
- **Step 4, coverage:** No ACs flagged as untestable.

**Ambiguities that need a decision before /definition-of-ready.** I wrote tests against my recommended interpretation of each:
1. **AC1 timing:** The expiry job runs every 60s by default, so a session can stay valid up to about 90s past 30 minutes. I recommend a request-time idle check as well as the background job, so a 401 does not depend on the job's schedule. Tests U3 and I3 cover this.
2. **AC2 vs AC3:** A form submission after expiry is rejected, so it cannot reset the timer. I recommend that an action on an expired session never revives it (test U7).
3. **Which actions count as activity:** Background polling or heartbeat requests could keep a session alive indefinitely. I recommend excluding them. This needs a domain decision.
4. **Resume token:** The story does not say whether the token is single-use or how it is generated. I recommend single-use, unguessable, and bound to the user (tests U10, U12). These are derived requirements and need story confirmation.
5. **Clock injection:** Tests assume the session service accepts an injectable clock so 30-minute idle periods can be simulated. If it does not, this is a blocking dependency.

---

## Output 1: Technical test plan

**Save to:** `artefacts/session-security-hardening/test-plans/sec-1-2-session-idle-timeout-test-plan.md`
*(Slug inferred from the discovery reference. Confirm it matches the story artefact.)*

### Test data strategy

| Layer | Source | Notes |
|---|---|---|
| Unit (AC1–AC3) | Synthetic: mock session objects, fake user IDs, fake tokens | In-memory fake Redis adapter; injectable clock |
| Integration | Redis test container, seeded per test | Synthetic data only, torn down after each test |
| NFR-PERF-1 | Synthetic: 10,000 seeded session records | Seeded in setup, removed in teardown |
| Credentials | None real | No real user credentials or session tokens |

Gaps: none, provided the clock injection assumption holds (see ambiguity 5).

### AC coverage

| AC | Unit | Integration | NFR | Status |
|---|---|---|---|---|
| AC1 | U1, U2, U3, U4 | I1, I3 | — | Covered |
| AC2 | U5, U6, U7 | I4 | — | Covered |
| AC3 | U8, U9, U10, U11, U12 | I2 | — | Covered |
| NFR-PERF-1 | — | — | NFR1 | Covered |

### Gap table

None. No layout-dependent ACs. No manual-only ACs.

### Unit tests

All unit tests must FAIL before implementation. The expected failure reason is listed for each.

**U1: Expiry check invalidates a session idle for 30 minutes (AC1)**
- Precondition: session with last activity at T−30m exactly, via injectable clock
- Action: run expiry check
- Expected: session removed from fake store; token lookup returns not-found
- Expected failure before implementation: expiry check does not exist

**U2: Expiry check does not invalidate a session idle for 29m59s (AC1, boundary)**
- Precondition: last activity at T−29m59s
- Action: run expiry check
- Expected: session still present and valid
- Edge case: yes (boundary)

**U3: Request with an idle-expired token returns 401 before the job runs (AC1, request-time check)**
- Precondition: last activity at T−31m; expiry job has not run
- Action: send authenticated request with the token
- Expected: 401 response; session not used
- Edge case: yes (resolves ambiguity 1)

**U4: Token removed from store returns 401 with the standard unauthorised body (AC1)**
- Precondition: session invalidated by U1
- Action: send request with the old token
- Expected: HTTP 401; body matches the API's standard unauthorised schema (exact schema to be confirmed from the API contract)

**U5: Each application action resets the idle timer to now + 30 minutes (AC2)**
- Parameterised over: navigation request, form submission, API call
- Precondition: session with last activity at T−20m
- Action: perform the action at T
- Expected: last activity = T; expiry time = T + 30m

**U6: Action at 29m59s resets the timer and prevents expiry at the original 30-minute mark (AC2, boundary)**
- Precondition: last activity at T−29m59s
- Action: perform action; advance clock to T+1m
- Expected: session still valid

**U7: Action on an already-expired session does not revive it (AC2, resolves ambiguity 2)**
- Precondition: last activity at T−31m, expiry job not yet run
- Action: submit form
- Expected: 401; last-activity timestamp unchanged; session not revived
- Edge case: yes

**U8: 401 on form submission stores submitted data under a resume token with 300s TTL (AC3)**
- Precondition: session expired; user submits form payload P
- Action: submit
- Expected: payload P stored in fake store keyed by resume token; TTL recorded as 300s

**U9: Session-expired response contains a resume token (AC3)**
- Expected: response carries a session-expired indicator and a resume token; token is non-empty and not the session token

**U10: Valid resume token after re-authentication returns the stored payload (AC3, resolves ambiguity 4)**
- Precondition: payload stored (U8); user re-authenticates within 5 minutes
- Action: present resume token
- Expected: payload P returned
- Expected token state after use: consumed (single-use, to be confirmed)

**U11: Resume token after the 5-minute TTL returns no data (AC3, boundary)**
- Precondition: payload stored; clock advanced to +5m01s
- Action: present resume token
- Expected: no payload returned; response indicates the data has expired

**U12: Resume token belonging to a different user does not return the payload (AC3, security, derived)**
- Precondition: payload stored for user A
- Action: user B re-authenticates and presents user A's resume token
- Expected: no payload returned; access denied
- Note: derived from AC3, not stated in the story. Requires confirmation.

### Integration tests

**I1: Scheduled job runs at the configured interval and expires idle sessions (AC1)**
- Setup: Redis test container; seed one session idle 31m and one active session
- Action: advance clock past one job interval (default 60s) and let the scheduler fire
- Expected: idle session removed; active session retained
- Note: include a test that changing the interval config changes the cadence

**I2: Form data key has a TTL of exactly 300 seconds in Redis (AC3)**
- Action: store form data via the real adapter
- Expected: Redis `TTL` on the resume key returns 300 (±1s)

**I3: Expired token returns 401 through the HTTP layer (AC1)**
- Setup: real HTTP server, Redis test container, expired session seeded
- Action: HTTP request with expired token
- Expected: 401 at the HTTP boundary

**I4: An action updates last-activity in Redis and the expiry job honours it (AC2)**
- Setup: session at T−25m
- Action: real HTTP API call at T; run expiry job at T+10m
- Expected: session still present

### NFR tests

**NFR1: Expiry background check completes within 200ms at p99 with 10,000 active sessions (NFR-PERF-1)**
- Tool: k6 (or equivalent: Artillery, JMeter). Confirm the tool is available before implementation.
- Setup: seed 10,000 synthetic session records in Redis; remove in teardown
- Action: trigger the expiry check N times (recommend N ≥ 100 so p99 is meaningful)
- Assertion: p99 completion time ≤ 200ms
- Scope: assert latency only. Do not add AC-level assertions to this test (EXP-007 rule).
- Failure: a run that does not complete counts as a failure.

### Completion check

- Unit: 12
- Integration: 4
- NFR: 1
- Total: 17
- ACs covered: 3 of 3
- Gaps: 0

---

## Output 2: AC verification script

**Save to:** `artefacts/session-security-hardening/verification-scripts/sec-1-2-session-idle-timeout-verification.md`

### Setup

- Use a **synthetic test account** only. Do not use a real user's account.
- Use a fresh browser session (private window) for each scenario.
- Some scenarios take 30+ minutes of real waiting. If the test environment supports a shortened idle timeout, use it and say so in the sign-off record.
- The exact wording of messages below is a placeholder until confirmed. Replace each `[confirm text]` with the real message at sign-off.

### Scenario 1: Idle session expires after 30 minutes (AC1)

1. Log in with the test account.
2. Do nothing for 30 minutes.
3. Click any page link in the menu.

**Expected:** You are taken to the login page. The message reads "[confirm text]".

**Negative check:** You are not shown the page you clicked, and no account data is visible.

### Scenario 2: Activity keeps the session alive (AC2)

1. Log in.
2. Every 20 minutes, click a page link.
3. Continue for 60 minutes.

**Expected:** You are still logged in at 60 minutes.

### Scenario 3: Activity near the limit resets the timer (AC2)

1. Log in.
2. Wait 25 minutes, then click a page link.
3. Wait 25 more minutes (50 minutes total since login).

**Expected:** You are still logged in. The 25-minute click reset the timer.

### Scenario 4: Unsaved form data survives expiry and can be recovered (AC3)

1. Log in and open the form.
2. Type data into the form but do not submit it.
3. Wait 30 minutes without clicking anything.
4. Click Submit.

**Expected:** The message "[confirm text]" appears with a resume code. Write the code down.

5. Log in again with the test account.
6. Enter the resume code where the application asks for it.

**Expected:** The form data you typed in step 2 is restored.

### Scenario 5: Recovery window closes after 5 minutes (AC3, negative)

1. Repeat steps 1–4 of Scenario 4.
2. Log in again and wait **more than 5 minutes** before entering the resume code.

**Expected:** The form data is not restored. The message reads "[confirm text]".

### Scenario 6: Old session does not work in another tab (AC1, negative)

1. Log in and open the app in two tabs.
2. Wait 30 minutes without activity in either tab.
3. In the second tab, click a page link.

**Expected:** The second tab shows the login page, not the content.

### Sign-off questions for the domain expert

Before coding begins, confirm these with the domain expert:
1. Should a resume code work only once? *(Assumed yes.)*
2. Do background requests (for example, a status check that runs every minute) count as activity? *(Assumed no.)*
3. Is 5 minutes the right recovery window?
4. What are the exact wording of the expiry and resume messages?

---

## State update: not written

I could not write `.github/pipeline-state.json`. Apply this to the project repository:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now, ISO 8601>",
  "testPlan": {
    "status": "written",
    "totalTests": 17,
    "passing": 0,
    "artefact": "artefacts/session-security-hardening/test-plans/sec-1-2-session-idle-timeout-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

The timing record for `.github/pipeline-timings.jsonl` also needs to be appended, with `skill: "test-plan"`, `stage: "test-plan"`, and `storySlug` set to the story's slug. I could not do that either.

## Capture log entries: not written

Add these to `workspace/capture-log.md` (source: agent-auto):
- AC1 vs. background job interval: request-time idle check added (U3, I3). Tolerance of up to 60s on the job cadence.
- AC2 vs. AC3: actions on expired sessions do not revive them (U7).
- Background requests excluded from "activity" pending domain confirmation.
- Resume token assumed single-use and user-bound (U10, U12). Derived, not stated in the story.
- Clock injection assumed for unit and integration timing tests. Blocking if unavailable.

---

## Completion

**Test plan complete for Automatically invalidate user session after 30 minutes of inactivity ✅** *(written as text, not saved to disk)*

- Technical test plan: 12 unit | 4 integration | 1 NFR | 3 of 3 ACs covered
- Verification script: 6 scenarios | 2 negative checks in scenarios 5–6 | 0 manual gap scenarios
- Test data: ready (synthetic, self-contained)
- **Blocking before coding:** confirm the test runner from `package.json`, confirm clock injection, and resolve ambiguities 1–4 with the story owner and domain expert.

**Recommended next step:** Send the verification script to the domain expert. Their answers to the sign-off questions are the human gate before coding begins. Then run /definition-of-ready.