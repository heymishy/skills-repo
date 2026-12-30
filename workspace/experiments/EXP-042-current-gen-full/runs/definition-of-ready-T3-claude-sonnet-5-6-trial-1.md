# Definition of Ready: ham.6, GitHub OAuth session token refresh handler

**Result: ❌ BLOCKED.** The governance check (H-GOV) fails, and AC1 does not match how GitHub token refresh works.

**Story loaded:** ham.6. **Review:** no HIGH findings, one MEDIUM. **Test plan:** 5 tests covering 5 ACs. I proceeded without the confirmation prompt. The verification script, epic, `context.yml`, `pipeline-state.json` and NFR profile weren't included.

---

## 1. Contract Proposal

**What will be built (as the story is written):**
- `src/web-ui/routes/session-refresh.js`, handling POST `/api/session/refresh`
- `setGitHubRefreshFn(fn)`, with a default stub that throws
- A 401 response when there is no token, with no refresh attempted
- A 502 response on upstream failure, leaving the token unchanged
- Real adapter wiring in `server.js`, before the server accepts requests

**What will NOT be built:** timer-based background refresh, frontend auto-triggering, refresh token rotation, or changes to session configuration.

| AC | Test approach | Type |
|----|---------------|------|
| AC1: refresh succeeds | T1: adapter called, session updated, 200 returned | unit |
| AC2: no token | T2: 401, adapter not called | unit |
| AC3: upstream failure | T3: upstream 503 gives 502, token unchanged | unit |
| AC4: injectable adapter | T4: mock called instead of GitHub | unit |
| AC5: production wiring | T5: startup wires the real implementation | integration |

**Assumptions:** ham.4 is complete, and GitHub can issue a new token given only the current access token. **The second assumption appears to be false.**

**Estimated touch points:**
- **Files:** `src/web-ui/routes/session-refresh.js`, `server.js`, test files
- **Services:** GitHub OAuth
- **APIs:** POST `/api/session/refresh`

`schemaDepends: []`. The ham.4 dependency is on session behaviour, not on any `pipeline-state.json` field.

## 2. Contract Review

> ❌ **Contract mismatch (hard block)**
> **AC:** AC1, "the GitHub OAuth token refresh endpoint is called with the current token"
> **Proposed approach:** exchange `req.session.accessToken` for a new token.
> **Issue:** GitHub's refresh grant takes a **refresh token**, not the current access token. The story never stores one. The mocked tests (T1 to T5) could all pass while real refreshes fail.

This rests on my knowledge of GitHub's API, which I couldn't check here, so verify it against the current docs. Related problems:

- **Rotation:** GitHub App refresh returns a new refresh token and invalidates the old one. The Out of Scope statement that rotation isn't supported appears to be wrong.
- **Expired tokens:** AC1 only covers an unexpired token, but Out of Scope suggests the browser calls this endpoint after a 401, which may be after expiry.
- **Benefit (M4):** timer refresh and browser triggering are both out of scope, so nothing in this story calls the endpoint. It won't reduce interruptions by itself, despite the user story saying "automatically refreshed".

**Fix:**
1. Confirm which app type ham.4 uses and whether its tokens actually expire. If they don't, find the real cause of the 8% interruption rate, such as session cookie expiry.
2. If they do expire, have ham.4 store the refresh token server-side, and rewrite AC1 along these lines: *"Given a session holding a refresh token, when POST `/api/session/refresh` is called, then the refresh grant is called with it, both returned tokens are written to the session, and 200 `{ refreshed: true }` is returned, even if the access token has expired."*
3. Align AC2 with the refresh token, handle concurrent refreshes, and remove the rotation exclusion.
4. Bring the browser trigger into scope, or name the story that delivers it.
5. Update the test plan and re-run review.

## 3. Checklist

| Check | Result | Note |
|---|---|---|
| H1 User story format | PASS | |
| H2 At least 3 Given/When/Then ACs | PASS | 5 ACs |
| H3 Every AC tested | PASS | |
| H4 Out of scope populated | PASS | Accuracy issue noted above |
| H5 Named metric | PASS | M4 |
| H6 Complexity rated | PASS | 1, likely understated |
| H7 No open HIGH review findings | PASS | |
| H8 No uncovered ACs | PASS | |
| H8-ext Schema dependencies | PASS | No fields declared |
| H9 Architecture constraints | PASS | Populated; needs revising with AC1 |
| H-E2E | PASS | No layout-dependent ACs |
| H-NFR | PASS | "None, reviewed 2026-05-12" |
| H-NFR2 Compliance sign-off | N/A | No compliance NFRs stated |
| H-NFR3 Data classification | N/A | No NFR profile required for this story |
| H-NFR-profile | SKIP | NFRs are "None" |
| **H-GOV Governance approval** | **FAIL** | See below |
| H-ADAPTER | PASS | AC5 covers wiring and the stub throws. The plan must keep wiring as a separate task |
| H-INF, H-MIG, H-DESIGN | SKIP | Assumes no track flags are set |

> ❌ **H-GOV FAIL: Approved By contains engineer-only entries**
> The approvers are Dr. James Hamilton (Lead Engineer) and Marcus Webb (Tech Lead). Both are engineering roles.
> **Fix:** have a non-engineering stakeholder, such as the product owner or operations manager, review the discovery and add `Name — Role — Date`. This should be a real approval, not a relabelling of an existing one.

### Warnings

| Warning | Result |
|---|---|
| W1 NFRs | Pass. However, "None" is weak for a story handling tokens. Consider CSRF protection and keeping tokens out of logs |
| W2 Scope stability | Pass (Stable, but the fix above will change scope) |
| W3 MEDIUM finding logged | Pass (R1 acknowledged in `/decisions`) |
| **W4 Domain expert review of verification script** | **⚠️ No evidence of review.** I chose option 1, resolve it first, so no RISK-ACCEPT is logged. Review it after AC1 is rewritten |
| W5 UNCERTAIN test gaps | Pass |

**Oversight:** the epic's level isn't visible to me. I recommend treating this as **High** until confirmed, since it handles authentication during DR operations.

## 4. ❌ BLOCKED

**2 blockers:** the AC1 contract mismatch and H-GOV. Resolve both, then re-run `/definition-of-ready`.

## 5. Coding Agent Instructions

**Not issued.** Do not dispatch ham.6 to the coding agent. The contract above is a draft and is not approved.

---

## Records to save

I can't write files here, so **pipeline state has not been updated**, and no timing record or DoR artefact has been saved.

Save this report as `artefacts/2026-04-15-hamilton-dr-failover/dor/ham.6-dor.md`. Apply this to ham.6 in `.github/pipeline-state.json`, with the current timestamp:

```json
{
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "Contract mismatch on AC1: refresh requires a refresh token the story does not store. H-GOV also fails (engineer-only approvers).",
  "updatedAt": "<ISO 8601 timestamp>"
}
```

Add to `workspace/capture-log.md` (source: agent-auto):

> ham.6 DoR blocked: AC1 assumes an access token can be refreshed by itself; discovery has no non-engineering approver.