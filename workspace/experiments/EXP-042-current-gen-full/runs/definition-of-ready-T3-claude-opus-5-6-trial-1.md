# Definition of Ready: ham.6, GitHub OAuth session token refresh handler

> ❌ **BLOCKED: 2 hard blocks**
> 1. **H-GOV:** the discovery approvers are all engineers.
> 2. **Contract mismatch (AC1/AC5):** the ACs refresh using the access token, but GitHub's refresh exchange needs a refresh token.
>
> Do not assign this story to the coding agent.

## Step 1: Story confirmed

- **Review:** no HIGH findings, 1 MEDIUM (R1)
- **Test plan:** 5 tests covering 5 ACs, no gaps
- **Verification script:** not included, so assumed to exist and pass
- **Confirmation:** took "go"

`.github/context.yml` was not included, so I used the canonical gate names.

## Step 2: Contract Proposal

**What will be built:**
- `src/web-ui/routes/session-refresh.js`: a POST `/api/session/refresh` handler that checks the session, calls the adapter, updates the session and maps errors.
- `setGitHubRefreshFn(fn)` on that module, with a default stub that throws.
- A real GitHub refresh implementation using `GITHUB_CLIENT_SECRET` server-side only.
- Route registration and adapter wiring in `server.js`, before requests are served.

**What will NOT be built:**
- Timer-based refresh, because the MVP is on-demand only.
- A browser trigger on 401, which the story excludes.
- The upstream GitHub error message in the 502 response (R1, deferred to post-MVP).
- Changes to `express-session` configuration.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 | T1: valid token, refresh called, session updated, 200 | Integration |
| AC2 | T2: no token, 401, adapter not called | Integration |
| AC3 | T3: upstream 503, 502 with status, token unchanged | Integration |
| AC4 | T4: injected mock called instead of GitHub | Unit |
| AC5 | T5: startup wires the real implementation | Integration |

The test plan summary does not state test types, so these are proposed.

**Assumptions:**
- ham.4 is complete and populates `req.session.accessToken`.
- The GitHub App has expiring user tokens enabled.
- ham.4 also stores a refresh token. **Nothing supplied confirms this.**

**Estimated touch points:**
- Files: `src/web-ui/routes/session-refresh.js`, `server.js`, related test files
- Services: web UI backend
- APIs: GitHub OAuth token endpoint, POST `/api/session/refresh`

**Schema dependencies:** `schemaDepends: []`. The ham.4 dependency is on session data, not pipeline-state fields.

## Step 3: Contract review

> ❌ **Contract mismatch: hard block**
> **AC:** AC1, "the GitHub OAuth token refresh endpoint is called with the current token", and AC5, which wires the real implementation.
> **Proposed approach:** a real GitHub refresh implementation, which must send a refresh token.
> **Issue:** GitHub App user tokens are renewed with `grant_type=refresh_token` and a separate refresh token. The access token is not accepted for this. As written, the mocked tests could pass while every production refresh fails.

This is based on my knowledge of GitHub's API, not a live check. Confirm it against GitHub's documentation when revising.

**Fix:**
1. Confirm whether ham.4 stores the refresh token. If not, add that to ham.4 or this story.
2. Rewrite AC1 and the Architecture Constraints to send the refresh token and save **both** returned tokens.
3. Correct the Out of Scope claim that rotation is unsupported. GitHub issues a new refresh token on each refresh and invalidates the old one, so discarding it would break the second refresh.
4. Extend AC3 to cover a 200 response with an `error` body, which GitHub's token endpoint can return for a bad refresh token.
5. Update T1 and T3, and test two consecutive refreshes.

AC2, AC4 and their tests align with the proposal.

## Checklist

I ran the remaining checks despite the mismatch so that all blockers appear in one pass.

| # | Result | Evidence |
|---|--------|----------|
| H1 | ✅ PASS | As / Want / So format, named operations persona |
| H2 | ✅ PASS | 5 ACs in Given / When / Then |
| H3 | ✅ PASS | T1–T5 map to AC1–AC5 |
| H4 | ✅ PASS | 3 exclusions listed, though the rotation item needs correcting |
| H5 | ✅ PASS | M4 named, with target and baseline |
| H6 | ✅ PASS | Complexity 1 (re-rate after the token fix) |
| H7 | ✅ PASS | No HIGH findings |
| H8 | ✅ PASS | No uncovered ACs |
| H8-ext | ✅ PASS | `schemaDepends: []` declared, no fields to check |
| H9 | ✅ PASS | Constraints populated, no Category E HIGH findings |
| H-E2E | ✅ PASS | No CSS-layout-dependent ACs |
| H-NFR | ✅ PASS | "NFRs: None — reviewed 2026-05-12" |
| H-NFR2 | ✅ PASS | No compliance NFR declared |
| H-NFR3 | N/A | No NFR profile required |
| H-NFR-profile | Skipped | NFR section is "None" |
| **H-GOV** | ❌ **FAIL** | Both approvers hold engineering roles |
| H-ADAPTER | ✅ PASS | AC5 scopes wiring and the stub must throw. The implementation plan must keep wiring as a separate task |
| H-INF, H-MIG, H-DESIGN | Skipped | No track flags shown in the supplied material |

> ❌ **H-GOV FAIL: Approved By contains engineer-only entries**
> Entries: Dr. James Hamilton (Lead Engineer) and Marcus Webb (Tech Lead).
> **Fix:** have a non-engineering approver, such as the product owner or an operations business stakeholder, review the discovery artefact. Then record them as `Name — Role — Date`. This must reflect a real approval.

## Warnings preview

Warnings are formally handled once the hard blocks clear. No risks were accepted in this run.

| # | Status |
|---|--------|
| W1 | Met. I still recommend revisiting "None", since the story handles credentials: consider token logging, CSRF protection and concurrent refreshes |
| W2 | Met: Stable, but reconfirm after the token fix |
| W3 | Met: R1 acknowledged in /decisions |
| W4 | Domain expert review of the verification script is not evidenced. Confirm on re-run |
| W5 | Met: no gaps |

**Also fix in the story (not a block):** the benefit claim does not match the scope. The story promises automatic, "proactive" refresh, but excludes both the timer and the browser trigger. This endpoint alone will not move M4, so name the story that delivers the trigger or reword the claim.

## Oversight and standards

- **Oversight level:** undetermined, because the parent epic was not included. Check it on re-run.
- **Standards injection:** the story has no `domain` field, so this was skipped.

## Coding Agent Instructions

**Withheld.** This block is only issued when all hard blocks pass.

## State update

**Not written:** I have no file access in this run, so no artefacts, timing record, capture log or pipeline state were saved. Apply this to the ham.6 entry in `.github/pipeline-state.json`, adding `updatedAt` at the time of writing:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "Contract mismatch: AC1/AC5 refresh with the access token, but GitHub requires a refresh token. Also H-GOV: Approved By contains engineer-only entries."
}
```

## Next steps

1. Get the non-engineering approval and record it in the discovery artefact.
2. Correct the story's token model, then update the test plan and verification script.
3. Re-run /review on the changed ACs, then /definition-of-ready.