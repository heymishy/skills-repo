# Definition of Ready: ham.6, GitHub OAuth session token refresh handler

**Result: BLOCKED.** Two hard blocks failed: H8-ext and H-GOV. Coding agent instructions are not produced until both pass.

---

## Contract Proposal (drafted for review)

No Contract Proposal was supplied, so I drafted one from the story and test plan. The story author needs to confirm it.

**What will be built:**
- New route handler `src/web-ui/routes/session-refresh.js` exposing POST `/api/session/refresh`.
- The handler reads `req.session.accessToken`, returns 401 if it is absent or null, and otherwise calls the injectable `refreshFn`.
- On a 2xx upstream response, the handler writes the new token to `req.session.accessToken` and returns 200 `{ refreshed: true }`.
- On a non-2xx upstream response, the handler returns 502 `{ error: "Token refresh failed", status }` and does not write to the session.
- Module export `setGitHubRefreshFn(fn)`, whose default stub throws.
- Production wiring in `server.js` that calls `setGitHubRefreshFn` with the real GitHub OAuth refresh implementation at startup. The client secret is read from `process.env.GITHUB_CLIENT_SECRET` and never sent to the browser.

**What will NOT be built:**
- Timer-based proactive refresh. Refresh is reactive, on demand only, for MVP.
- Refresh token rotation. GitHub Apps do not support it here.
- Frontend auto-trigger on 401. The browser-side logic is out of scope.
- Changes to `express-session` configuration.
- Surfacing upstream error messages in the 502 body. This is deferred under review finding R1.

**How each AC will be verified:**

| AC | Test approach | Type |
|----|---------------|------|
| AC1 valid token → refresh, session updated, 200 | Integration test on the route with the injected mock; assert the session field is updated and the response body is correct | integration |
| AC2 no token → 401, no refresh call | Unit test on the route; assert the mock was not called | unit |
| AC3 upstream non-2xx → 502, token unchanged | Integration test with the mock returning 503; assert the status and that the session token is unchanged | integration |
| AC4 injected mock used, not real endpoint | Unit test; assert the mock was invoked and no network call was made | unit |
| AC5 server.js wires real implementation at startup | Wiring test (T5); assert `setGitHubRefreshFn` is called at startup with a non-stub implementation | integration |

**Assumptions:**
- ham.4 is complete and `req.session.accessToken` is already populated by the login flow.
- GitHub's refresh endpoint returns a new access token in the response body.
- The test harness can construct an `express-session` instance without a real store.

**Estimated touch points:**
- Files: `src/web-ui/routes/session-refresh.js`, `server.js`, test files for the route and wiring
- Services: none beyond the web UI backend
- APIs: GitHub OAuth token refresh endpoint (mocked in tests)

---

## Contract Review

Each AC was checked against the proposal. No AC-level mismatches were found. The proposal verifies observable session and HTTP behaviour for AC1–AC3, the injectable adapter for AC4, and the startup wiring for AC5.

✅ **Contract review passed.**

---

## Hard Block Checklist

| # | Check | Result | Notes |
|---|-------|--------|-------|
| H1 | As / Want / So with named persona | PASS | "Hamilton operations team member" is a named role. |
| H2 | At least 3 ACs in Given / When / Then | PASS | 5 ACs, all in GWT form. |
| H3 | Every AC has a test in the test plan | PASS | T1–T5 map one-to-one to AC1–AC5. |
| H4 | Out-of-scope populated | PASS | Three items listed. |
| H5 | Benefit linkage names a metric | PASS | M4 named. |
| H6 | Complexity rated | PASS | Complexity 1. |
| H7 | No unresolved HIGH review findings | PASS | Only R1 (MEDIUM). |
| H8 | No uncovered ACs | PASS | Gap table is empty. |
| **H8-ext** | **Schema dependency declaration** | **FAIL** | The story lists upstream ham.4, so the DoR contract must include a `schemaDepends: [...]` declaration. None is present. |
| H9 | Architecture Constraints populated; no Category E HIGH | PASS | Populated; no HIGH findings. |
| H-E2E | CSS-layout-dependent ACs without tooling | PASS | No ACs are CSS-layout-dependent. |
| H-NFR | NFR profile or explicit "None" | PASS | "NFRs: None — reviewed 2026-05-12". |
| H-NFR2 | Compliance NFRs have sign-off | PASS | No compliance NFRs declared. |
| H-NFR3 | Data classification not blank | PASS (N/A) | No NFR profile exists because NFRs are None. |
| H-NFR-profile | NFR profile exists if NFRs declared | PASS (N/A) | NFRs are None, so the check is skipped. |
| **H-GOV** | **Non-engineering approver present** | **FAIL** | Both approvers are engineering roles. See below. |
| H-ADAPTER | Injectable adapter wiring | PASS | AC5 scopes `server.js` wiring. The stub default throws. Separate wiring task to be confirmed in the implementation plan (see instructions). |
| H-INF | Infra-plan gate | SKIP | `hasInfraTrack` not supplied. |
| H-MIG | Migration-review gate | SKIP | `hasMigrationTrack` not supplied. |
| H-DESIGN | Design-token gate | SKIP | `hasDesignSystemTrack` not supplied. |

### H8-ext FAIL
**Issue:** The story depends on ham.4, but no `schemaDepends` declaration is in the DoR contract.
**Fix:** Add a `schemaDepends` declaration to the DoR contract. The story touches only the runtime session object, not pipeline-state fields, so the likely correct value is `schemaDepends: []`. Confirm this against `pipeline-state.schema.json` before sign-off. I could not read that file in this run.

### H-GOV FAIL
**Issue:** The `## Approved By` section lists only:
- Dr. James Hamilton, Lead Engineer
- Marcus Webb, Tech Lead

Both are engineering roles. H-GOV requires at least one named non-engineering approver.
**Fix:** Add a named non-engineering approver (for example, a product owner or business stakeholder) to `## Approved By` in `artefacts/2026-04-15-hamilton-dr-failover/discovery.md`, in the format `Name — Role — Date`. I have not invented a name.

---

## Warnings

| # | Check | Status | Notes |
|---|-------|--------|-------|
| W1 | NFRs populated or confirmed None | ✅ Acknowledged | "None — reviewed 2026-05-12". |
| W2 | Scope stability declared | ✅ Resolved | "Stable". |
| W3 | MEDIUM review findings in /decisions | ✅ Resolved | R1 acknowledged by operator and deferred to post-MVP. |
| W4 | Verification script reviewed by a domain expert | ⚠️ Not evidenced | No record of expert review was supplied. Risk: AC verification may not reflect operator expectations. Recommended action: confirm the review before sign-off. I have not logged a RISK-ACCEPT for this. |
| W5 | No unaddressed UNCERTAIN items | ✅ Resolved | No gaps. |

---

## Oversight Level

Epic oversight level was not supplied. Because this story changes the authentication session layer, I have assumed **High** oversight. Named sign-off is required before assignment, once the blocks above are resolved. Confirm the epic's actual level.

---

## Verdict

❌ **BLOCKED: 2 hard blocks failed (H8-ext, H-GOV)**

Resolve both, then re-run `/definition-of-ready`.

---

## Coding Agent Instructions

Not produced. The instructions block is produced only when all hard blocks pass.

---

## State Update

I have no file-write tools in this run, so I could not update `.github/pipeline-state.json` or write the DoR artefact. Apply this update:

```json
{
  "storyId": "ham.6",
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H8-ext: missing schemaDepends declaration; H-GOV: Approved By contains engineer-only entries",
  "updatedAt": "2026-12-30T00:00:00Z"
}
```

Guardrail updates for H9, H-NFR, H-NFR2, and H-NFR3 also need writing. Use only schema-valid status values (`met`, `not-met`, `na`, `excepted`, `not-assessed`).

**Timing record:** not written. Append to `.github/pipeline-timings.jsonl` with `skill: "definition-of-ready"`, `stage: "definition-of-ready"`, `storySlug: "ham.6"`.

**Capture signal:** Write to `workspace/capture-log.md` (source: agent-auto): H-GOV approver gap and H8-ext schema declaration gap were the blocker causes.

Pipeline state updated ❌ (not written in this run; update above to apply).