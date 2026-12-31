# Definition of Ready: ham.6, GitHub OAuth session token refresh handler

**Result: BLOCKED.** Two issues stop sign-off: a failed governance gate (H-GOV) and a contract mismatch in AC1. No file writes were possible in this environment, so the artefacts and state update below are drafted for you to save.

---

## 1. Entry condition check

| Requirement | Status |
|---|---|
| Story artefact | Present |
| Review report, PASS, no HIGH findings | Present (one MEDIUM, R1, acknowledged) |
| Test plan | Present (T1–T5, no gaps) |
| AC verification script | Present as an extract. Assumed complete. |

Entry conditions are met.

---

## 2. Contract Proposal

> **Contract Proposal: GitHub OAuth session token refresh handler (ham.6)**
>
> **What will be built:**
> - `src/web-ui/routes/session-refresh.js`: an Express route handler for `POST /api/session/refresh`. It reads `req.session.accessToken`, returns 401 if it is absent or null, and otherwise calls the injected refresh function.
> - On success it writes the returned token back to `req.session.accessToken` and returns `200 { refreshed: true }`. On a non-2xx upstream response it returns `502 { error: "Token refresh failed", status: <upstream_status> }` and leaves the session token unchanged.
> - A module-level `setGitHubRefreshFn(fn)` injectable adapter. Its default stub throws rather than returning null or empty.
> - A production wiring call in `server.js` that installs the real GitHub OAuth refresh implementation at startup, before any request is handled.
>
> **What will NOT be built:**
> - Proactive or timer-based background refresh. Refresh is reactive, on demand only, for MVP.
> - Refresh token rotation.
> - Frontend auto-trigger on 401. The browser-side retry logic is a separate story.
> - Any change to `express-session` configuration.
>
> **How each AC will be verified:**
>
> | AC | Test approach | Type |
> |----|---------------|------|
> | AC1: valid token → refresh called, token written back, 200 | T1: route test with mock refresh fn, asserting session update and response body | integration |
> | AC2: no token → 401, no refresh call | T2: route test with empty session, asserting the mock is not called | unit |
> | AC3: upstream non-2xx → 502, token unchanged | T3: route test with mock returning 503, asserting the 502 body and unchanged session | unit |
> | AC4: injected mock is used, not the real endpoint | T4: `setGitHubRefreshFn(mock)` then invoke the route, asserting the mock was called | unit |
> | AC5: server startup wires the real implementation | T5: wiring test confirming `setGitHubRefreshFn` is called with the production implementation at startup | integration |
>
> **Assumptions:**
> - ham.4 (initial OAuth login) is complete and sets `req.session.accessToken`. Not verified from the supplied artefacts.
> - `GITHUB_CLIENT_SECRET` is present in the process environment and is never sent to the browser.
> - The GitHub refresh call goes through a server-side path that does not expose the client secret.
> - The refresh call can be made with the access token alone. See the contract review below: this assumption is challenged.
>
> **Estimated touch points:**
> - Files: `src/web-ui/routes/session-refresh.js` (new), `server.js` (modified), the route and wiring test files (new)
> - Services: GitHub OAuth token endpoint
> - APIs: `POST /api/session/refresh` (new), GitHub OAuth token refresh endpoint (external)

---

## 3. Contract review

❌ **Contract mismatch: hard block**
- **AC:** AC1: "the GitHub OAuth token refresh endpoint is called with the current token"
- **Proposed approach:** call the refresh endpoint with `req.session.accessToken`
- **Issue:** GitHub's OAuth refresh is a `refresh_token` grant. It requires the refresh token, not the access token. The story's architecture stores only `req.session.accessToken` and never stores a refresh token, so AC1 cannot be met as written. The story must either store the refresh token in the session (with a corresponding ham.4 change and a security review of where it is held) or be restated against a grant type that accepts the access token.

❌ **Revise the Contract Proposal before proceeding.**

Contract review: **FAIL**.

---

## 4. Checklist

| # | Check | Result | Notes |
|---|---|---|---|
| H1 | As / Want / So with named persona | PASS | Persona is a role ("Hamilton operations team member"). Acceptable, but a named individual persona would be stronger. |
| H2 | ≥3 ACs in Given/When/Then | PASS | 5 ACs |
| H3 | Every AC has a test | PASS | T1–T5 |
| H4 | Out-of-scope populated | PASS | |
| H5 | Benefit linkage names a metric | PASS | M4 |
| H6 | Complexity rated | PASS | 1 |
| H7 | No unresolved HIGH review findings | PASS | R1 is MEDIUM |
| H8 | No uncovered ACs | PASS | |
| H8-ext | Schema dependency declaration | PASS (judgement call) | Upstream ham.4 is declared, so a `schemaDepends` declaration is required. I declare `schemaDepends: []`. The ham.4 dependency is code-level (`req.session.accessToken`), not a `pipeline-state.schema.json` field, so no field can be checked. If you consider session fields schema-relevant, this becomes a hard block. |
| H9 | Architecture Constraints populated; no Category E HIGH | PASS | |
| H-E2E | CSS-layout-dependent ACs need E2E tooling | PASS (N/A) | No CSS-layout ACs |
| H-NFR | NFR profile or explicit "None" | PASS | "NFRs: None — reviewed 2026-05-12" |
| H-NFR2 | Compliance NFRs have sign-off | PASS (N/A) | None declared |
| H-NFR3 | Data classification not blank | PASS (N/A) | No NFR profile required because NFRs are "None" |
| H-NFR-profile | NFR profile exists if NFRs declared | PASS (N/A) | NFRs are "None" |
| **H-GOV** | **Approved By has ≥1 named non-engineering approver** | **❌ FAIL** | See below |
| H-ADAPTER | Injectable adapter has wiring AC, throwing stub, separate wiring task | PASS | AC5 scopes server.js wiring. The implementation plan must keep wiring as a separate task from the handler. |
| H-INF | Infra-plan gate | PASS (skipped) | `hasInfraTrack` not set |
| H-MIG | Migration-review gate | PASS (skipped) | `hasMigrationTrack` not set |
| H-DESIGN | Design-token gate | PASS (skipped) | `hasDesignSystemTrack` not set |
| Contract review | Contract matches ACs | ❌ FAIL | See section 3 |

**H-GOV detail: FAIL, all approvers are engineering roles.**

> ❌ **H-GOV FAIL: Approved By contains engineer-only entries**
> Both entries in `## Approved By` are engineering roles ("Lead Engineer", "Tech Lead"). H-GOV requires at least one named non-engineering approver. The entries are present and correctly formatted, so this is not an empty or missing section.
> Resolution: add a named non-engineering approver (for example, a product owner or the Hamilton operations lead) to the discovery artefact's `## Approved By` section.

**Warnings**

| # | Check | Status | Note |
|---|---|---|---|
| W1 | NFRs populated or "None — confirmed" | Acknowledged | Explicit "None" with review date |
| W2 | Scope stability declared | Acknowledged | "Stable" |
| W3 | MEDIUM findings logged in /decisions | Acknowledged | R1 deferred; operator acknowledged it |
| W4 | Verification script reviewed by domain expert | **Open** | The extract was reviewed by a payments operations lead, which may not be the right domain for an operator session story. The steps are also generic placeholders ("Set up the Given, perform the When…"). Recommended option: resolve it now by having the script reviewed by an operator-session domain expert with concrete steps. Not acknowledged, so no RISK-ACCEPT is logged. |
| W5 | No unaddressed UNCERTAIN items | Acknowledged | None listed |

No new RISK-ACCEPT was taken, so there is nothing to log in /decisions from this run.

---

## 5. Oversight level

Not determinable from the supplied artefacts. The epic is needed to confirm. If the epic is High, named sign-off is required once the blocks are cleared. Medium is assumed for planning purposes.

---

## 6. Standards injection

No `domain` field is listed on the story, so this step is skipped silently.

---

## 7. Decision

**❌ BLOCKED: 2 blockers**

1. **H-GOV FAIL:** add a named non-engineering approver to `## Approved By`.
2. **Contract review FAIL (AC1):** resolve the refresh-token mismatch. Either store the refresh token in the session (requires a ham.4 change and security review) or restate AC1 against an access-token-compatible flow.

Re-run `/definition-of-ready` after both are fixed. Also resolve W4 before sign-off.

**Coding agent instructions:** withheld. This block is produced only when all hard blocks pass.

---

## 8. State update (drafted, not written)

Apply to `.github/pipeline-state.json` in the project repository for ham.6:

```json
{
  "stage": "definition-of-ready",
  "dorStatus": "blocked",
  "health": "red",
  "blocker": "H-GOV FAIL: Approved By contains engineer-only entries; Contract review FAIL: AC1 requires refresh_token grant but no refresh token is stored",
  "updatedAt": "2026-12-31T00:00:00Z"
}
```

Guardrail updates:
- H9: no guardrail IDs referenced in Architecture Constraints, so no entries to update.
- H-NFR: NFRs are "None", so no `NFR-*` entries.

Timing record and capture-log entry, both to be written when files are writable:
- Timing record: `skill: "definition-of-ready"`, `stage: "definition-of-ready"`, `storySlug: "ham-6"`. The start time was not captured in this run, so it should be recorded at the next run.
- Capture log (`workspace/capture-log.md`, source agent-auto): "ham.6 DoR blocked. H-GOV: approvers are engineering-only. AC1: GitHub refresh requires refresh_token, which the architecture does not store."

Pipeline state updated: **not written.** This environment has no file-write capability. The values above should be applied by hand or on the next run.