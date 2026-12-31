I can't read or write files in this environment, so I can't save the artefacts to the `artefacts/` paths. The full contents of both outputs, the pipeline state update, and the capture-log entry are below so you can save them. I also couldn't read `package.json` directly, so I used the test runner stated in the repo test setup (`npm test` → `node scripts/run-all-tests.js`, plain Node `assert`).

## Entry conditions

- Story artefact: present (SEC-1.2, 3 ACs in Given/When/Then).
- Review: PASS, run 1, 0 HIGH / 0 MEDIUM / 0 LOW.

## Decisions taken (non-interactive)

- **Step 1:** Proceeding with the story as provided.
- **Step 2:** Option 1, repo standard. Runner is `npm test` → `node scripts/run-all-tests.js`, plain Node `assert`.
- **Step 3 (test data):** Option 6, mixed.
  - Unit tests: synthetic mock sessions, fake user IDs and tokens, in-memory fake Redis adapter.
  - Integration tests: Redis test container.
  - NFR-PERF-1: generated seed data (10,000 synthetic sessions) created in k6 setup and torn down afterward.
  - PCI or sensitivity follow-up: not applicable, since no real credentials or tokens are used.
  - Data ownership: option 1, self-contained.
- **Step 3a (E2E / layout):** No AC is layout-dependent. No drag-drop, coordinates, or CSS-position behaviour appears in the ACs. Playwright exists in `tests/e2e/`, so an optional browser-level smoke test of the AC3 flow is available but not required.
- **Step 4 (untestable ACs):** None flagged. Time-based behaviour is testable with an injected clock, so no sleeps are needed.

**Assumptions I've made that the story does not state.** Each is tested, but a domain owner should confirm them:
1. Expiry boundary: a session is expired when idle time is ≥ 30 minutes.
2. Resume token: single-use and bound to the user who created it (required for AC3 to be safe on shared devices).
3. The 401 body for expired sessions returns the resume token only on the form-submission path that preserves data.

---

# Output 1: Technical test plan
*Save to:* `artefacts/session-security-hardening/test-plans/SEC-1.2-test-plan.md`

## Test data strategy
- **Source:** Mixed (option 6). Synthetic only.
- **PCI / sensitivity:** Not in scope. No real user credentials or session tokens.
- **Ownership:** Self-contained. Tests generate their own data in setup and teardown.
- **Time:** Injected clock for all time-based tests. No `sleep` calls.
- **Dependency gap:** ⚠️ The k6 load-test tool and its seed script are not confirmed in this repo (see gap table, G-1).

## AC coverage

| AC | Unit | Integration | NFR | Notes |
|----|------|-------------|-----|-------|
| AC1 | U1–U4 | I1, I2 | — | Expiry and 401 |
| AC2 | U5–U8 | I3 | — | Timer reset |
| AC3 | U9–U12 | I4, I5 | — | Resume flow |
| NFR-PERF-1 | — | — | N1 | Threshold only |

## Unit tests (in-memory fake adapter, injected clock)

| ID | Name | AC | Precondition | Action | Expected | Edge |
|----|------|----|--------------|--------|----------|------|
| U1 | expiry check invalidates session idle for 30 minutes | AC1 | Session `lastActivity` = now − 30m | Run expiry check | Session flagged invalid | Boundary |
| U2 | expiry check keeps session idle for 29m59s | AC1 | `lastActivity` = now − 29m59s | Run expiry check | Session still valid | Boundary |
| U3 | expiry check removes token from store | AC1 | Expired session in store | Run expiry check | `store.get(token)` returns null | — |
| U4 | request with expired token returns 401 | AC1 | Token removed (U3) | Send authenticated request | HTTP 401 Unauthorised | — |
| U5 | application action resets idle timer to 30 minutes | AC2 | Session at now − 25m | Record action | `lastActivity` = now | — |
| U6 | action at 29m59s extends expiry to 30m after that action | AC2 | Session at now − 29m59s | Record action, advance 29m | Session still valid | Boundary |
| U7 | navigation, form submission, and API call each reset timer | AC2 | Session at now − 20m | Perform each action type | `lastActivity` = now for each | Parameterised ×3 |
| U8 | action on one session does not reset another user's timer | AC2 | Two sessions, both idle 20m | Action on session A | Session B `lastActivity` unchanged | Negative |
| U9 | expired-session form submit returns 401 with resume token | AC3 | Expired session, form payload | Submit form | 401 body contains `resumeToken`; store holds payload | — |
| U10 | valid resume token returns preserved form data after re-auth | AC3 | U9 state; user re-authenticated | Retrieve with token | Payload identical to submitted | — |
| U11 | resume data is not retrievable after 5 minutes | AC3 | U9 state | Advance clock 5m 1s; retrieve | Not found | TTL |
| U12 | resume token from one user cannot be used by another *(assumption 2)* | AC3 | Token issued to user A | Retrieve as user B | Rejected; no data returned | Negative |

## Integration tests (Redis test container)

| ID | Name | AC | Action | Expected |
|----|------|----|--------|----------|
| I1 | expiry job registers with 60s default interval and is configurable | AC1 | Start service with no config; then with override | Interval is 60000ms by default; override applied |
| I2 | full idle expiry over HTTP returns 401 | AC1 | Login; advance clock 30m; job tick; request | 401; Redis key absent |
| I3 | HTTP activity refreshes Redis TTL | AC2 | Login; advance 25m; call API; check TTL | TTL reset to ~30m |
| I4 | resume form key has TTL ≤ 300s and is keyed by resume token | AC3 | Submit form on expired session; inspect Redis | Key name includes token; TTL ≤ 300 |
| I5 | AC3 end-to-end: expire, submit, re-authenticate, retrieve | AC3 | Full flow over HTTP | Data returned intact to same user |
| I6 | request racing with expiry tick returns 200 or 401, never 500 | AC1 | Concurrent request and job tick | No 5xx |

## NFR tests

| ID | NFR | Tool | Scenario | Threshold |
|----|-----|------|----------|-----------|
| N1 | NFR-PERF-1 | k6 | Seed 10,000 synthetic sessions in Redis test instance; trigger expiry check; measure completion | p99 < 200ms |

Scope rule: N1 asserts the latency threshold only. It contains no AC1–AC3 functional assertions.

## Gap table

| ID | Gap type | Affected | Handling | Owner / action |
|----|----------|----------|----------|----------------|
| G-1 | Tooling | NFR-PERF-1 | k6 not confirmed configured. Add to /decisions as DEPENDENCY and block /definition-of-ready until resolved. | Platform / dev |
| G-2 | Assumption | AC1 boundary, AC3 token binding | Tests U1, U2, U12 written to stated assumptions. Confirm with domain owner before implementation. | Product owner |

No layout-dependent gaps. `hasLayoutDependentGaps: false`.

---

# Output 2: AC verification script
*Save to:* `artefacts/session-security-hardening/verification-scripts/SEC-1.2-verification.md`

**Purpose:** Pre-code sign-off, post-merge smoke test, and delivery review.

**Setup:** Use a test account. Confirm the method for fast-forwarding time (a test-only clock override or a 30-minute wait). ⚠️ *Setup method not confirmed for this repo.*

**Placeholder wording:** Messages marked `[ ]` are placeholders. The domain owner must supply the exact wording before sign-off.

### Scenario 1 — Idle session ends (AC1)
1. Sign in with your test account.
2. Do nothing for 30 minutes (or fast-forward per setup).
3. Click any page link.
4. **Expected:** You are asked to sign in again. Message: `[session-expired message]`.
5. **Negative check:** You should *not* still see the signed-in page with your data.

### Scenario 2 — Activity keeps the session alive (AC2)
1. Sign in. Wait 25 minutes.
2. Click a navigation link, submit a form, or trigger a save.
3. Wait another 25 minutes, then click a link.
4. **Expected:** You are still signed in.
5. **Negative check:** If you are signed out at step 3, the activity did not reset the timer.

### Scenario 3 — Unsaved form data survives expiry (AC3)
1. Sign in. Open a form and type text, but do not submit.
2. Wait 30 minutes for the session to expire.
3. Click Submit.
4. **Expected:** You see a session-expired page with a resume token shown as `[token display]`.
5. Sign in again. Use the resume option and enter the token.
6. **Expected:** Your typed text is back in the form exactly as you entered it.
7. **Negative check:** Try the same resume token from a different test account. It must be refused.
8. **Expiry check:** Repeat steps 1–4, then wait 6 minutes before resuming. **Expected:** Data is gone.

### Scenario 4 — Performance (NFR-PERF-1)
Not manual. Verified by the k6 load test (N1). Smoke test does not repeat it.

---

# Pipeline state (proposed)

**Not written.** I couldn't write `.github/pipeline-state.json`. Apply this in the project repo:

```json
{
  "stage": "test-plan",
  "updatedAt": "<now>",
  "testPlan": {
    "status": "written",
    "totalTests": 17,
    "passing": 0,
    "artefact": "artefacts/session-security-hardening/test-plans/SEC-1.2-test-plan.md"
  },
  "acTotal": 3,
  "acVerified": 0,
  "health": "green",
  "hasLayoutDependentGaps": false,
  "e2eToolingRequired": false
}
```

Timing record (not appended, since I couldn't run `appendTimingRecord`): `{skill: "test-plan", featureSlug: "session-security-hardening", storySlug: "SEC-1.2", stage: "test-plan", startedAt: <time this run started>}`.

**Capture log entry** (`workspace/capture-log.md`, source: agent-auto):
- Untestable-gap decisions: none.
- Test-design choices: boundary at ≥30m expires; resume token single-use and user-bound (unconfirmed); k6 tooling dependency (G-1).

---

## Status

- **Test plan:** Complete, but not saved. Must be written to the path above.
- **Pipeline state and timings:** Not written. The "Pipeline state updated ✅" confirmation does not apply.
- **Before coding:** Resolve G-1 (k6) and confirm assumptions 1–3 with the domain owner. The verification script is the sign-off gate.