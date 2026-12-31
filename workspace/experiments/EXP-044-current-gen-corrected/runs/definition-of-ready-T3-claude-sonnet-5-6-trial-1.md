# Definition of Ready: ham.6, GitHub OAuth session token refresh handler

**Verdict: ❌ BLOCKED.** The governance approval check (H-GOV) fails, and the contract review found that AC1 and AC3 don't match how GitHub token refresh works. No coding agent instructions are issued.

**Story loaded:** 5 ACs, 5 tests, 5 verification scenarios. Review has no HIGH findings. I took "go" as the confirmation. `context.yml`, `pipeline-state.json` and the epic weren't included.

---

## 1. Contract Proposal

**What will be built**
- `src/web-ui/routes/session-refresh.js`, handling POST `/api/session/refresh`:
  - returns 401 if there is no `req.session.accessToken`
  - otherwise calls the injectable refresh function
  - writes the new token to the session on success
  - returns 502 on upstream failure, leaving the session unchanged
- `setGitHubRefreshFn(fn)`, with a default stub that throws.
- The real GitHub refresh implementation, using `GITHUB_CLIENT_SECRET` server-side only.
- Production wiring in `server.js`, as a separate task from the handler.

**What will NOT be built**
- Timer-based pre-emptive refresh.
- A browser-side trigger on 401.
- Changes to session configuration.

**How each AC will be verified**

| AC | Test approach | Type |
|----|---------------|------|
| AC1: successful refresh | T1: refresh function called, session updated, 200 `{ refreshed: true }` | Integration |
| AC2: no session | T2: 401 returned, refresh function not called | Unit |
| AC3: upstream failure | T3: upstream 503 gives 502, token unchanged | Integration |
| AC4: injectable adapter | T4: mock called instead of GitHub | Unit |
| AC5: production wiring | T5: `server.js` sets the real function at startup | Integration |

**Assumptions**
- ham.4 uses a GitHub App with expiring user tokens.
- ham.4 stores, or can be changed to store, the refresh token in the session.

**Estimated touch points**
- **Files:** `src/web-ui/routes/session-refresh.js`, `server.js`, related tests
- **Services:** GitHub OAuth token endpoint
- **APIs:** POST `/api/session/refresh`

**schemaDepends:** `[]`. The ham.4 dependency is on session-layer code, and I identified no `pipeline-state.json` fields that this story needs.

## 2. Contract Review

These findings rest on my knowledge of GitHub's API. I couldn't check the live documentation here, so please confirm them there.

> ❌ **Contract mismatch 1: hard block (AC1)**
> **AC:** the refresh endpoint "is called with the current token".
> **Issue:** GitHub refreshes using a **refresh token** (`grant_type=refresh_token`), not the current access token. An implementation that follows AC1 literally would fail against real GitHub, while T1 could still pass against a mock.

> ❌ **Contract mismatch 2: hard block (AC3)**
> **AC:** failure is defined as a non-2xx response.
> **Issue:** GitHub's token endpoint can report errors such as `bad_refresh_token` in the body of a **200** response. A handler following AC3 could treat that as success and overwrite the session token with nothing. T3 only tests a 503.

**Related problem in Out of Scope:** it says GitHub doesn't rotate refresh tokens for GitHub Apps. It does: each refresh returns a new refresh token and invalidates the old one. If the new one isn't saved, the next refresh fails, which defeats M4.

**Suggested story changes**
- **AC1:** "Given a session with an access token and a refresh token, when POST `/api/session/refresh` is called, then GitHub is called with the refresh token, both returned tokens are saved to the session, and 200 `{ refreshed: true }` is returned."
- **AC1 condition:** drop "unexpired". A refresh triggered by a 401 will usually happen with an expired token.
- **AC2:** also decide what happens when the access token exists but the refresh token is missing.
- **AC3:** "non-2xx response, **or a response with an error field or no access token**". Both stored tokens stay unchanged. Define what `status` contains for a 200 error.
- **Follow-through:** update the architecture constraints, T1, T3, verification scenarios 1 and 3, and ham.4 if it discards the refresh token.

If ham.4 actually uses a classic OAuth App, there is no refresh flow to call, and the story's premise needs revisiting.

## 3. Checklist

| Check | Result | Evidence |
|-------|--------|----------|
| H1 User story format | ✅ PASS | Named persona: Hamilton operations team member |
| H2 At least 3 Given/When/Then ACs | ✅ PASS | 5 ACs |
| H3 Every AC tested | ✅ PASS | T1–T5 |
| H4 Out of scope | ✅ PASS | Populated (but see the rotation error above) |
| H5 Benefit linkage | ✅ PASS | M4 |
| H6 Complexity | ✅ PASS | 1 (worth re-rating after the changes) |
| H7 No unresolved HIGH findings | ✅ PASS | None in the review |
| H8 No uncovered ACs | ✅ PASS | No gaps |
| H8-ext Schema dependencies | ✅ PASS | `schemaDepends: []`, so no fields to check |
| H9 Architecture constraints | ✅ PASS | Populated, no Category E HIGH |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "None — reviewed 2026-05-12" |
| H-NFR2 Compliance sign-off | ✅ PASS | No compliance NFRs named |
| H-NFR3 Data classification | N/A | No NFR profile, as NFRs are "None" |
| H-NFR-profile | Skipped | NFRs are "None" |
| **H-GOV Governance approval** | ❌ **FAIL** | Engineer-only approvers |
| H-ADAPTER | ✅ PASS | AC5 covers wiring and the stub throws. The implementation plan must keep wiring as a separate task |
| H-INF, H-MIG, H-DESIGN | Skipped | Assumed no track flags are set |

## 4. Result: BLOCKED

> ❌ **H-GOV FAIL: Approved By contains engineer-only entries**
> The entries are James Hamilton (Lead Engineer) and Marcus Webb (Tech Lead). At least one named non-engineering approver is required.
> **Fix:** have a product owner or business stakeholder review and approve the discovery, then record `Name — Role — Date` under `## Approved By`. The payments operations lead who reviewed the verification script may be a suitable person to ask, but that review is not discovery approval.

> ❌ **Contract mismatches on AC1 and AC3**
> **Fix:** amend the story and tests as above, then re-run the review and this check.

**Warnings (preview, none blocking)**
- **W1–W5:** none triggered on the documents as given. R1 is already acknowledged in `/decisions`.
- **NFRs:** "None" is surprising for a story that handles tokens and a client secret. Consider stating that tokens are never logged or returned to the browser.
- **User value:** the browser trigger is out of scope, so this story alone won't stop operators being logged out. Check that another story covers it, or M4 won't move.

**Oversight level:** not determined, because the parent epic wasn't included. Check it on the re-run.

## 5. Coding Agent Instructions

**Not issued.** Don't assign ham.6 to the coding agent or run `/issue-dispatch` until the blocks are cleared.

---

## State update (not written)

I have no file access here, so **pipeline state has not been updated**, no timing record was appended, and no artefacts were saved. Apply this to the ham.6 entry in `.github/pipeline-state.json`:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H-GOV: discovery Approved By contains engineer-only entries",
  "updatedAt": "2026-12-31"
}
```

Suggested line for `workspace/capture-log.md`:

> 2026-12-31 (agent-auto): ham.6 DoR blocked. H-GOV has no non-engineering approver. AC1 and AC3 conflict with GitHub's refresh-token flow (to be confirmed against GitHub docs).