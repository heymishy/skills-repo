# Definition of Ready: ham.6 - GitHub OAuth session token refresh handler

> **Story loaded:** GitHub OAuth session token refresh handler
> **Review:** PASS - no HIGH findings, 1 MEDIUM (acknowledged)
> **Test plan:** 5 tests covering 5 ACs
> **Verification script:** 5 scenarios

**Result: ❌ BLOCKED.** Two things stop sign-off:
1. **H-GOV:** the discovery artefact has only engineering approvers.
2. **Contract mismatch on AC1:** the ACs describe a GitHub refresh call that won't work as written.

I continued the checklist past the contract mismatch so you get every problem in one pass. The epic and pipeline-state entry were not included, so any check relying on them is marked as assumed.

---

## CONTRACT PROPOSAL

**What will be built**
- `src/web-ui/routes/session-refresh.js`: handler for POST `/api/session/refresh`, exporting `setGitHubRefreshFn(fn)`. The default stub throws.
- A real GitHub refresh function that reads `GITHUB_CLIENT_SECRET` from the server environment and never sends it to the browser.
- `server.js`: route registration, plus a `setGitHubRefreshFn(realImpl)` call before requests are handled.
- To work against GitHub, the real function must send a stored **refresh token**, not `req.session.accessToken`. This departs from AC1 (see Contract Review).

**What will NOT be built**
- Timer-based background refresh: on-demand only for MVP.
- Browser logic that calls the endpoint after a 401: explicitly out of scope.
- GitHub's error message in the 502 body: finding R1, deferred to post-MVP.
- Changes to `express-session` configuration.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | T1: valid token, adapter called, session updated, 200 `{ refreshed: true }` | Integration (mock adapter) |
| AC2 | T2: absent or null token, 401, adapter not called | Unit |
| AC3 | T3: upstream 503, 502 with upstream status, session token unchanged | Integration (mock adapter) |
| AC4 | T4: injected mock called instead of GitHub | Unit |
| AC5 | T5: real implementation wired at `server.js` startup | Integration |

**Assumptions**
- ham.4 is complete and stores the token in `req.session.accessToken`.
- The GitHub App has expiring user tokens enabled, consistent with the 8-hour expiry in the story.
- ham.4 is not stated to save GitHub's refresh token. This needs checking.

**Estimated touch points**
- Files: `src/web-ui/routes/session-refresh.js`, `server.js`, related tests, possibly the ham.4 login callback
- Services: GitHub OAuth
- APIs: POST `/api/session/refresh` (new), GitHub's OAuth token endpoint

**`schemaDepends: []`**: the ham.4 dependency is on runtime session data, not on any `pipeline-state.schema.json` field.

---

## CONTRACT REVIEW

> ❌ **Contract mismatch - hard block**
> **AC:** AC1, "the GitHub OAuth token refresh endpoint is called with the current token"
> **Proposed approach:** call GitHub with a stored refresh token.
> **Issue:** GitHub's refresh exchange requires `grant_type=refresh_token` and the separate refresh token issued at login. It does not accept the access token. T1 would still pass because its adapter is mocked, so the failure would first appear in production.

**Related corrections**
- **Rotation:** the Out of Scope section says GitHub doesn't support refresh token rotation. For GitHub App user tokens, each refresh returns a new refresh token and invalidates the old one. The handler must save both tokens, or the second refresh will fail.
- **AC3:** GitHub's OAuth endpoint can return HTTP 200 with an `error` in the body. Checking only for non-2xx could overwrite the session with an empty token.
- **AC1's precondition:** it covers only an *unexpired* token, but the intended trigger is a 401, when the token has usually expired. That case has no AC or test.

AC2, AC4 and AC5 align with the proposal.

---

## CHECKLIST

### Hard blocks

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format; persona is a Hamilton operations team member |
| H2 | ✅ PASS | 5 ACs in Given / When / Then |
| H3 | ✅ PASS | T1-T5 map to AC1-AC5 |
| H4 | ✅ PASS | 3 out-of-scope items; one needs the rotation correction above |
| H5 | ✅ PASS | M4 named; see the benefit concern below |
| H6 | ✅ PASS | Complexity 1; re-rate if ham.4 must change |
| H7 | ✅ PASS | No HIGH findings |
| H8 | ✅ PASS | No uncovered ACs against the current text |
| H8-ext | ✅ PASS | Upstream ham.4 declared; `schemaDepends: []` included, no fields to check |
| H9 | ✅ PASS | Constraints populated; no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "NFRs: None - reviewed 2026-05-12" |
| H-NFR2 | ✅ PASS | No compliance NFRs declared |
| H-NFR3 | N/A | No NFR profile required for this story |
| H-NFR-profile | Skipped | NFR section is "None" |
| **H-GOV** | ❌ **FAIL** | Both approvers hold engineering roles |
| H-ADAPTER | ✅ PASS | AC5 scopes wiring and the stub must throw; the implementation plan must keep wiring as a separate task |
| H-INF | Skipped | No `hasInfraTrack` flag shown; assumed absent |
| H-MIG | Skipped | No `hasMigrationTrack` flag shown; assumed absent |
| H-DESIGN | Skipped | No `hasDesignSystemTrack` flag shown; assumed absent |

### Warnings

| # | Result | Evidence |
|---|--------|----------|
| W1 | ✅ Clear | NFRs explicitly None, with review date |
| W2 | ✅ Clear | Scope declared Stable |
| W3 | ✅ Clear | R1 acknowledged in /decisions |
| W4 | ✅ Clear | Script reviewed by the payments operations lead |
| W5 | ✅ Clear | No gaps in the test plan |

No new RISK-ACCEPT entries are needed.

**Benefit concern (not a formal block):** this story alone is unlikely to move M4. It promises "automatic" and "proactive" refresh, but both background refresh and the browser trigger are out of scope, so nothing calls the endpoint. I recommend naming the story that delivers the trigger and stating that M4 depends on both.

**Oversight level:** not determined, because the epic was not included. Confirm it on re-run.
**Standards injection:** the story has no `domain` field, so this was skipped.

---

## READY/BLOCKED

> ❌ **BLOCKED - 1 checklist hard block and 1 contract mismatch**
>
> **H-GOV FAIL - Approved By contains engineer-only entries**
> Dr. James Hamilton (Lead Engineer) and Marcus Webb (Tech Lead) are both in engineering roles. At least one named non-engineering approver is required.
> **Fix:** have a product owner or business stakeholder review the discovery artefact, then record their approval under `## Approved By` as `Name — Role — Date`. The payments operations lead may be a suitable candidate, but their verification script review does not count as discovery approval.
>
> **Contract mismatch - AC1**
> **Fix:**
> 1. Check whether ham.4 saves GitHub's refresh token. If not, add that to ham.4 or to this story.
> 2. Revise the ACs. Suggested wording:
>    - **AC1:** Given `req.session.accessToken` and `req.session.refreshToken` exist, whether or not the access token has expired, when POST `/api/session/refresh` is called, then GitHub is called with the refresh token, both returned tokens are saved to the session, and 200 `{ refreshed: true }` is returned.
>    - **AC2:** extend the 401 case to cover a missing refresh token.
>    - **AC3:** treat a 200 response with an `error` body, or without an access token, as a failed refresh. Return 502 and leave both tokens unchanged.
> 3. Correct the refresh token wording in Architecture Constraints and the rotation statement in Out of Scope.
> 4. Update the test plan and verification script for expired access tokens, saving both tokens, a missing refresh token, and 200-with-error responses.
> 5. Re-run /review on the changed ACs, then /definition-of-ready.

---

## CODING AGENT INSTRUCTIONS

**Withheld.** This block is only produced when all hard blocks pass. Do not assign ham.6 to the coding agent or start the inner loop yet.

---

## State update

**Pipeline state has not been updated.** I have no file access in this run, so no artefact, timing record or capture-log entry was saved either. Apply this to the ham.6 entry in `.github/pipeline-state.json`, setting `updatedAt` to the time of writing:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "Contract mismatch AC1: GitHub refresh requires the stored refresh token, not the access token. H-GOV: Approved By contains engineer-only entries."
}
```

**For `workspace/capture-log.md` (source: agent-auto):** ham.6's mocked adapter tests hid an incorrect assumption about GitHub's refresh API. Check adapter ACs against the provider's documented contract during /review.