# Review Report: Read an organisation's rule file through the product repository connection and record which rules were applied — Run 2

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — N/A / G — applies to the test plan (the story's real touchpoint `src/web-ui/routes/skills.js`, see 2-H1, will need Category G) / H — N/A
**Outcome:** FAIL

## Review diff against run 1

| Run 1 finding | Status in run 2 |
|---|---|
| 1-H1 whose token reads | Resolved as a decision (owner option 2, four distinct states, root listing, failures never cached). The refusal position it relies on is wrong in production, see 2-H1. Partly resolved. |
| 1-H2 no AC for unreadable | Resolved on paper (AC9, AC10, AC12); true only on a code path that production does not take (2-H1). |
| 1-M1 cache | Resolved except the "tightening never lags" statement, which is false (2-M2). |
| 1-M2 wiring and test mode | Partly resolved (AC14); the two-layer adapter is ambiguous (2-M5). |
| 1-M3 unit of lookup | Claimed resolved, but the resolver named is keyed by feature slug, not tenant (2-M1), and the "runs first" refusal is unreachable (2-H1). Not resolved. |
| 1-M4 audit window | Resolved (`appliedToVerdict`, state, notice kind). |
| 1-M5 migration | Resolved (AC13). |
| 1-M6 timeout | Claimed resolved (1500 ms total); the adapter's timeout is per request, so the total is not bounded (2-M4). Not resolved. |
| 1-M7 design track | Resolved. |
| 1-M8 mock shapes | Resolved. |
| 1-L1 to 1-L6 | Resolved. |

## HIGH findings

- **[2-H1]** C / E — The fail-closed read is placed in code that does not run in production, and several ACs assert behaviour that is false there. The story puts the read "immediately after the repository is resolved and before the artefact is committed and before the stage is marked complete", in `handlePostGateConfirm` (`src/web-ui/routes/journey.js` about line 2680 to 2768, the acdg-s1 block). That whole block sits inside `if (!session._stageDone)`. The code's own comment at about line 2849 says the real stage completion, the artefact commit and `completeStage` happen earlier, in the chat-turn handler in `src/web-ui/routes/skills.js` (about lines 5913 to 6058), which sets `session._stageDone = true` "before the operator ever reaches this gate-confirm request", so the journey.js block "almost always" is skipped. In that skills.js path an unresolved repository is swallowed (`_dasOwnerRepo = null; // proceed unchanged`), and only a failed commit stops the stage. Failure scenarios: (a) AC9 and AC10 say the response is 502 with "the artefact is not committed, the stage is NOT marked complete"; in production both are already done before gate-confirm runs, so the tests pass (they construct a session with `_stageDone` unset) while the product behaves differently, and the sentence shown to the person ("the stage has not been marked complete") is untrue; (b) AC6, "the existing acdg-s1 502 refusal is returned unchanged and this story's read does not run", describes the same unreachable block; for a journey with a `productId` whose resolution fails, the production path silently proceeds, and the new read has no repository to read: the story's "no-repository means only a journey with no productId or a product row without owner or name" is not what the production path produces (`_pipelineStateOwnerRepo = null` at about line 2860, a silent null); (c) the story names no change to `skills.js` although that is where the stage completes.
  Fix: decide where the read sits and say so truthfully. Either (1) at the top of `handlePostGateConfirm`, outside the `_stageDone` block, and state that the stage is already recorded complete and the refusal stops the move on (the wording `gac-s4` already uses: "The stage is already recorded as complete; this refusal stops the move on to the next stage"), rewriting AC9, AC10, AC6 and AC12 accordingly; or (2) also in the `skills.js` chat-turn handler before the commit, naming `skills.js` as a touchpoint (its test fixture check, Category G, then applies). In both cases the resolution-failed-with-productId case must be refused, not defaulted. The test plan must drive the real production sequence (a session with `_stageDone` already true).

## MEDIUM findings

- **[2-M1]** E — Tenant isolation of the lookup. The story says the repository is resolved "exactly as the artefact commit already does it", by `ownerRepoForFeature(journey.featureSlug, token)`. That function runs `SELECT product_id, tenant_id FROM journeys WHERE feature_slug = $1` with no tenant condition (`src/web-ui/adapters/export-data-source.js` about line 134), so two tenants with the same feature slug return the first row found. Scenario: tenant B confirms a stage of a journey with a slug that tenant A also has; the owner and repository (and with them the rule file and the cache key) can be tenant A's. The cache key includes `tenantId` from the journey, so the key would pair tenant B's id with tenant A's repository. Fix: resolve from `journey.productId` and `journey.tenantId` that the handler already holds, with a tenant-scoped product query, and add an isolation test with a colliding slug.
- **[2-M2]** C — "Tightening is never lagging, loosening lags up to 5 minutes" is false. A cached `no-file` (or an older file) keeps being used for up to 5 minutes after the organisation adds a file or raises a number, so tightening lags, and that is the direction a sceptical lead cares about. Also with several machines a refresh reaches one machine. Rewrite the statement and the accepted-risk entry for decisions.md: both directions lag up to 5 minutes per process.
- **[2-M3]** C — Recovery after a malformed file is cached. The 502 message must tell the person what to do (fix the file at `governance/tenant-rules.json`, then press refresh on the gates view for that product, and that another machine may take up to 5 minutes). AC10 asserts the reason but not the recovery instruction or that the refresh control is linked from the refusal. See the answer to item 4 in the summary.
- **[2-M4]** C — AC9 and the 1500 millisecond budget. `realFetchRepoPath` passes `timeoutMs` to a per-request abort timer in `fetchGithubContentsResponse`; the file fetch and the root listing are two requests, so passing 1500 to each gives up to 3000. The reader must pass the remaining budget to the second call. Also an abort comes back as `ArtefactFetchError` with `cause === 'timeout'`, which the story's class table would label `fetch-failed` unless it checks the cause. A test double wired with `setFetchRepoPath` ignores `timeoutMs`, so the timeout test needs a slow fake server or a race in the reader, which the story does not choose.
- **[2-M5]** C / E — Two adapters are described. The reader `readTenantRulesFile(owner, repo, path, token, timeoutMs)` is a new injectable, but the root listing (a different call, with an empty path and a different result type) has no named function, and the reader "calls the wired function through `getFetchRepoPath()` with five arguments". In `NODE_ENV=test` `server.js` wires neither `setFetchRepoPath(realFetchRepoPath)` nor presumably the reader (it is wired only when `NODE_ENV !== 'test'`), so AC14's "through the real adapter against a fake GitHub server" also needs `setFetchRepoPath(realFetchRepoPath)` in the test and `GITHUB_API_BASE_URL` set before `artefact-fetcher.js` is first required (it reads the variable at load). State the interface for the listing, which function the wiring function wires, and the ordering constraint. Also precondition: `realFetchRepoPath` with an empty path builds `.../contents/` (trailing slash); the fake server must serve that exact URL, and a repository that is empty (no commit) answers 404 on GitHub, so a freshly connected empty repository shows as `repository-not-visible`. Say so in the notice text or treat as accepted.
- **[2-M6]** C — Compound ACs. AC2, AC3, AC4, AC10, AC10b, AC13 and AC14 each contain two or three separate Given/When/Then scenarios, and AC10 lists eight malformed inputs plus a view assertion. They are separate observable outcomes and a failure in one hides the others. Split into one AC per outcome (AC10 into confirm refusal and view message; AC10b into cached-served, refresh-after-fix and failed-read-never-overwrites; AC14 into three).
- **[2-M7]** E — The refresh is a state-changing POST on a new route; the story requires no CSRF check (`_csrf.csrfGuard`, as `handlePostGateConfirm` does) and states no content for the "refreshed less than 30 seconds ago" notice's authorisation test (a person from another tenant). Add an AC: refresh without a valid CSRF token is rejected, and a refresh for a product of another tenant answers 404.
- **[2-M8]** E — `governance/check-list.json` touchpoint missing. It cites `src/web-ui/routes/journey.js` in 14 places (including line 2807) and `src/enforcement/cli-gate-advance.js` line 217, and `src/enforcement/check-list.js` fails when a cited line moves. This story adds code to `journey.js`, so `node scripts/check-gate-list.js` (run by `tests/check-gac-s4-web-check-results.js` line 935) fails after the edit. gac-s10a named this for `cli-outer-loop.js`; this story must name `governance/check-list.json` and the check-gate-list test, and update the web notes at about line 176 and its siblings.

## LOW findings

- **[2-L1]** C — `repo_provider` may hold a value other than GitHub; the reader calls the GitHub API regardless. Say what a non-GitHub provider gives (state `no-repository` with a notice, or refuse).
- **[2-L2]** C — This story alone makes every confirmation for every product with a connected repository depend on a GitHub read and refuse on a malformed file, while changing no verdict until gac-s10c ships. Say so in the story so the release order (s10b and s10c together or s10c promptly) is deliberate.
- **[2-L3]** C — The viewer's token and the confirmer's token can differ: the view shows "could not be read with your sign-in" for a viewer whose colleague's confirm succeeds from cache. Accepted by decision 2026-12-18, but state it in the view's text so it is not read as the organisation's fault.
- **[2-L4]** C — AC12 and `not-read-test-mode`: rows are saved only when a store is wired, and `runAndRecord` returns `ran: false` in test mode with no store, so the recorded state `not-read-test-mode` is reachable only with the fake database wired. Say so in AC14.
- **[2-L5]** E — Malformed reasons returned by `interpretTenantRules` go into the 502 body and the view; the test must assert the reason text never contains a key or value from the file (a duplicate-key reason that names the key would echo file text).
- **[2-L6]** D — Single-flight on a cache miss is not stated: ten concurrent confirmations after expiry make ten GitHub reads.

## SCORE

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 2 | FAIL (2-H1 ACs describe an unreachable path; 2-M6 compound ACs) |
| Completeness | 3 | PASS at the threshold (2-M8 touchpoint missing) |

Category E: ADR-012 and ADR-013 respected; D37 parts 1 to 4 present; MC-SEC-01 cited; product constraint 4 stated but 2-M1 shows the resolver is not tenant-scoped; `req.session.accessToken` used correctly.

## VERDICT

FAIL — one HIGH: the fail-closed refusal and the acdg-s1 reference sit in a code block that production skips (the stage is completed and committed in `skills.js` first), so AC6, AC9, AC10 and AC12 describe behaviour production does not have. Not ready for /test-plan until 2-H1 is decided and the ACs rewritten; 2-M1, 2-M2, 2-M4, 2-M5 and 2-M8 should be fixed in the same edit.
