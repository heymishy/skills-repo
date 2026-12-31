# Test plan: SEC-1.2 session idle expiry

**Entry check:** The story has three Given/When/Then ACs. The review report wasn't included, so I've assumed it passed.

## Resolve these before coding

The plan covers all three ACs, but these gaps in the story affect security or test outcomes. I recommend settling them before `/definition-of-ready`.

| # | Issue | Assumed in this plan |
|---|---|---|
| D1 | **AC3 doesn't say who may retrieve saved form data.** On a shared device, anyone holding the resume token could read the previous user's input. | Only the same user, after re-authenticating |
| D2 | **AC3 could let any invalid token write data to Redis.** AC1 also removes the session, so the server can't tell whose submission it is. | Keep a short-lived record of expired sessions (token hash and user ID) that can't be used to sign in |
| D3 | **The check runs every 60s**, so a session idle for over 30 minutes could still be used, and revived, before the next run. | Expiry is also enforced on each request; idle time of 30:00 or more counts as expired |
| D4 | **"Any application action" may include automatic polling**, which would keep an unattended session alive indefinitely. | Not decided, so no test. Recommend that background polling does not reset the timer |
| D5 | **Saved forms may contain passwords or card data.** | Not decided, so no test. Recommend never saving those fields |

## Choices made

| Step | Choice |
|---|---|
| Story | SEC-1.2 |
| Test context | Option 1, the repo's configured stack. **I couldn't read `package.json`, so the runner is unconfirmed.** Replace `<TEST_COMMAND>` with the real command. |
| Test data | Option 6, mixed: synthetic data, plus seeded Redis for the performance test |
| Untestable ACs | None |
| Browser layout check | No AC depends on layout, so no E2E browser test is required for that reason |

---

## Output 1: Technical test plan

Intended path: `artefacts/2026-03-10-session-security-hardening/test-plans/sec-1.2-session-idle-expiry-test-plan.md`

### Test data strategy

- **Source:** Synthetic users (`user-A`, `user-B`), tokens (`test-token-001`) and form payloads (`{ note: "synthetic text" }`).
- **Ownership:** Self-contained. Each test seeds and clears its own data.
- **Time:** An injectable clock with an in-memory store. Redis expiry uses real time, so container tests assert the TTL value instead of waiting.
- **Performance:** 10,000 synthetic sessions in a Redis test container.
- **Sensitivity:** No real credentials or tokens. PCI scope depends on which forms exist (D5).
- **Data gaps:** None.

### Assumed interfaces

These are proposals, so rename them to fit the codebase:

- `createSessionService({ store, clock })` with `create`, `validate`, `touch` and `runExpiryCheck`
- `startExpiryJob({ service, intervalMs })`
- `GET /resume/:resumeToken`
- Expired form response: `401 { error: "session_expired", resumeToken }`

### Unit tests

All must fail before implementation.

| ID | Test name | AC | Precondition → action | Expected result | Edge |
|---|---|---|---|---|---|
| U1 | expires session idle for 30 minutes | AC1 | Session last active at T → run check at T+30:00 | Token no longer in the store | Yes |
| U2 | keeps session idle for 29:59 | AC1 | Last active at T → run check at T+29:59 | Token still in the store | Yes |
| U3 | removes only idle sessions | AC1 | One idle and one active session → run check | Idle one removed, active one unchanged | No |
| U4 | rejects expired session before check has run (D3) | AC1, AC2 | Last active at T → validate at T+30:01, no check run | Rejected; last-activity time not updated; token removed | Yes |
| U5 | resets idle timer on activity | AC2 | Last active at T → touch at T+10:00 | Last activity is T+10:00 | No |
| U6 | measures expiry from latest activity | AC2 | Touch at T+29:00 → run check at T+58:59, then T+59:00 | Present after the first, removed after the second | Yes |
| U7 | runs check on configured interval | AC1 | Start job with default, then with 10,000ms → advance fake timers | Check runs once per 60s by default, once per 10s when configured | No |
| U8 | discards saved form data after 5 minutes | AC3 | Data saved at T → read at T+4:59, then T+5:00 | Returned at first read, not found at second | Yes |

### Integration tests

These run through HTTP, the session service and the store.

| ID | Test name | AC | Precondition → action | Expected result |
|---|---|---|---|---|
| I1 | returns 401 for expired token | AC1 | Sign in, advance 30 minutes, run check → request a protected route | Status 401; no session key in the store |
| I2 | resets timer for navigation, form submit and API call | AC2 | For each type: sign in, advance 20 minutes, act, advance 20 minutes → request | Status 200 in all three cases |
| I3 | does not delete session refreshed during check | AC1, AC2 | Pause the adapter between the check's read and delete → touch the session, then resume | Session still exists. If the server has already judged it expired (30:00 or more), the touch must instead be rejected, so set up this race at 29:59 as the read crosses the deadline |
| I4 | saves form data on expired submit | AC3 | Expired session → submit form | Status 401, `error: "session_expired"`, non-empty `resumeToken`; stored data equals the payload; TTL above 295s and at most 300s |
| I5 | returns saved data after re-authentication | AC3 | After I4, `user-A` signs in → `GET /resume/:resumeToken` | Status 200; body equals the submitted payload exactly |

**I3 setup note:** the race must be driven with a controlled clock. The check reads a session it considers expired, while a request that arrived just before the deadline writes a newer activity time. The delete must be conditional on the activity time being unchanged.

### Proposed security tests (depend on D1 and D2)

| ID | Test name | AC | Action | Expected result |
|---|---|---|---|---|
| S1 | denies another user's resume token | AC3 | `user-B` requests `user-A`'s resume token | Status 404; no form data in the response |
| S2 | denies unauthenticated retrieval | AC3 | Request a resume token without signing in | Status 401; no form data in the response |
| S3 | saves nothing for an unrecognised token | AC3 | Submit a form with a never-issued token | Status 401; no `resumeToken`; no new key in the store |

### NFR test

**P1: expiry check p99 is at most 200ms with 10,000 sessions (NFR-PERF-1)**

- **Harness:** A timing script that calls `runExpiryCheck()` directly on one application instance against a Redis container. HTTP tools such as k6 can't trigger a background job directly.
- **Runs:** 200, re-seeding before each one. Time only the check.
- **Data mixes:** Measured separately: 10% expired (typical) and 100% expired (worst case).
- **Assertion:** p99 ≤ 200ms for each mix. No functional assertions.
- **Limits:** A do-nothing stub would pass this, so it only means something alongside U1 and U3. The reference hardware is unspecified, so record it with each result.

### AC coverage

| Requirement | Unit | Integration | NFR | Manual |
|---|---|---|---|---|
| AC1 | U1–U4, U7 | I1, I3 | – | Scenarios 1, 6 |
| AC2 | U4–U6 | I2, I3 | – | Scenario 2 |
| AC3 | U8 | I4, I5, S1–S3 | – | Scenarios 3–5 |
| NFR-PERF-1 | – | – | P1 | Scenario 7 |

**Total:** 17 tests (8 unit, 8 integration including 3 proposed, 1 NFR).

### Gaps

| Gap | Type | Handling |
|---|---|---|
| Real 30-minute behaviour is only simulated | Time-dependent | Manual Scenario 6 |
| Browser behaviour after an expired submit (sign-in screen, restoring the form) is not specified | Unspecified behaviour | Server behaviour is tested; confirm the screens before coding |
| Manual testing needs a shorter idle limit | Test tooling dependency | Add a setting for non-production use only; production stays at 30 minutes |

---

## Output 2: AC verification script

Intended path: `artefacts/2026-03-10-session-security-hardening/verification-scripts/sec-1.2-session-idle-expiry-verification.md`

### Setup

1. Ask a developer for a test copy of the application where you are signed out after **1 minute** of inactivity instead of 30, with the check running every 5 seconds.
2. You need two made-up accounts, User A and User B.
3. Sign out between scenarios and start each one fresh.
4. Developers run the automated tests first with `<TEST_COMMAND>` (to be confirmed).

The story doesn't name screens, buttons or messages. Fill these in once they are designed.

**Scenario 1: You are signed out when idle (AC1)**
1. Sign in as User A.
2. Don't touch anything for 70 seconds.
3. Click a link to another page.

**Expected:** You are asked to sign in again. **Broken if:** the page opens normally.

**Scenario 2: Using the application keeps you signed in (AC2)**
1. Sign in as User A.
2. Wait 40 seconds, then click a link to another page.
3. Wait 40 seconds, then submit a form.
4. Wait 40 seconds, then click another link.

**Expected:** You stay signed in throughout. **Broken if:** you are asked to sign in at any point.

**Scenario 3: You can recover what you typed (AC3)**
1. Sign in as User A and open a form.
2. Type `Recovery test 123`, then wait 70 seconds.
3. Submit the form.
4. Sign in again as User A when asked, and choose to recover your entry.

**Expected:** You are told your session expired, and after signing in you see `Recovery test 123` exactly as typed. **Broken if:** the text is lost or changed.

**Scenario 4: Saved entries don't last forever (AC3)**
1. Repeat steps 1–3 of Scenario 3.
2. Wait 6 minutes, then sign in and try to recover the entry.

**Expected:** The entry is no longer available. This takes longer than the usual 2 minutes.

**Scenario 5: Another person can't see your entry (proposed, D1)**
1. Repeat steps 1–3 of Scenario 3.
2. Sign in as User B in the same browser and try to recover the entry, including by going back to any recovery link.

**Expected:** User B never sees `Recovery test 123`.

**Scenario 6: The real 30-minute limit (after merge)**
1. Using the normal 30-minute setting, sign in in two separate browsers.
2. Leave the first alone for 31 minutes, then click a link.
3. In the second, click a link every 10 minutes during that time.

**Expected:** The first asks you to sign in. The second stays signed in.

**Scenario 7: Speed with many users**
Ask a developer for the latest speed test result.

**Expected:** With 10,000 signed-in sessions, the slowest 1 in 100 checks is still within 0.2 seconds, allowing for that 99% cut-off.

---

## Pipeline records (not written)

I have no file access here, so neither file was saved and **pipeline state was not updated**. No timing record was added to `.github/pipeline-timings.jsonl`, because I have no real start time to record.

Apply this to the story in `.github/pipeline-state.json` after saving the files, setting `updatedAt` to the time you save:

```json
{
  "stage": "test-plan",
  "updatedAt": "<ISO 8601 time>",
  "testPlan": {
    "status": "written",
    "totalTests": 17,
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

Entry for `workspace/capture-log.md`:

> (source: agent-auto) SEC-1.2: expiry tested with an injected clock; performance tested with a direct timing harness rather than an HTTP load tool; S1–S3 are proposed pending D1 and D2; real 30-minute expiry is checked manually.

**Next step:** Have a domain or security owner confirm the verification script and decide D1–D5. Then run `/definition-of-ready`.