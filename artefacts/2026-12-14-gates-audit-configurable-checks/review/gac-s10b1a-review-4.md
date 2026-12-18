# Review Report: Resolve a product's repository for its own tenant and read its rule file through the repository connection — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F, G, H — N/A (no test file in scope yet)
**Outcome:** PASS (no HIGH; five MEDIUM)

## Review diff against runs 1 to 3 (checked against the real code)

| Earlier finding | Status in run 4 |
|---|---|
| 1-H1 whose token, 1-H2 no unreadable state | Resolved (owner option 2; classes; AC3, AC6 to AC13). |
| 2-M1 resolver not tenant scoped | Resolved. Verified `ownerRepoForFeature` selects by slug with no tenant; the products key is `product_id`; `getProductRepoForTenant` SQL is right. |
| 3-H1 relay has no pool | Resolved in design: `getDbPool()` exists and is exported (`export-data-source.js` line 43), wired at `server.js` 337 and with the fake db at 2260. Unclassified pool failures remain (4-M1, 4-M2). |
| 3-M1 wrong column, null provider | Resolved (AC5, AC6). |
| 3-M6 resolved object unnamed | Resolved (named once, AC15). |
| 3-M7 large file | Resolved in design; needs `size` in the listing mapping (verified: `realFetchRepoPath` maps only name, path, type, line 298). |
| 3-L2 tolerance | Resolved (1750 ms). |
| 2-M4 budget | Resolved in design: five-argument `realFetchRepoPath` and `cause === 'timeout'` verified; but the timer covers response headers only (4-L2). |

Claimed but not resolved: none outright.

## HIGH findings

None.

## MEDIUM findings

- **[4-M1]** C / E — Failures with no class. Three paths have no stated outcome: (a) `pool.query` throws in `getProductRepoForTenant` (database down); AC4's "no exception" covers only a missing pool; (b) the reader meets a failure that is not an `ArtefactNotFoundError`, `ArtefactFetchError` or `TypeError`, for example a `SyntaxError` from `response.json()` on a 200 answer with a non-JSON body (`fetchGithubContentsResponse` does not wrap it); (c) `repo_owner` present but unusual. Scenario: the database blips, the exception leaves `handlePostGateConfirm`, the person gets a 500 after the stage is recorded complete, with no recovery sentence. Fix: add classes `lookup-failed` and a catch-all to `fetch-failed`, an AC for each, and a row in gac-s10b1c's recovery table.
- **[4-M2]** E — A missing pool is fail-open in production. AC4 makes "no database pool wired" `no-repository` with the platform values. With `DATABASE_URL` set and the pool unwired (a startup or wiring defect) every organisation's file is silently ignored. Fix: `no-repository` for no pool only when `DATABASE_URL` is unset; otherwise `unreadable`, class `lookup-failed`. Test mode keeps its own state.
- **[4-M3]** C — Order of the test-mode shortcut and the lookup is unstated. AC14 returns `not-read-test-mode` when no reader is wired, but AC3 and AC6 need the product lookup. Verified: eight existing tests drive `handlePostGateConfirm` with a `productId` and hand-rolled pools whose `query` answers only the old SQL and returns `{ rows: [] }` for the new `SELECT repo_provider, ...` (for example `check-acdg-s1-commit-guard.js` lines 68 to 83); several set no `NODE_ENV`. Scenario: for a checked stage those tests would see `product-not-found` and a 502. Fix: state the order (test mode with no reader wired answers before any query), and name those eight files as touchpoints to audit.
- **[4-M4]** E — The platform floors and modes the resolver passes to `interpretTenantRules` have no named source or root (see gac-s10a2 4-M2), and loader notices (`floors-unreadable`, `modes-unreadable`) are not said to appear in `resolvedRules.notices`. Say both.
- **[4-M5]** E — Identity of the tenant. The handler uses `journey.tenantId || req.session.tenantId` for recording, but the story looks up "by `journey.tenantId`". A journey with a null `tenantId` gives `product-not-found` and a refusal. Also the handler never checks that the journey belongs to the session's tenant, so a confirm posted for another tenant's journey resolves that tenant's product and tries to read it with the caller's token. State the fallback, and refuse when both tenant ids are present and differ.

## LOW findings

- **[4-L1]** C — AC11 does not say the first request answers not found; the "second request gets the remaining budget" only exists if it does.
- **[4-L2]** C — The timer in `fetchGithubContentsResponse` is cleared once headers arrive, so a slow body can exceed 1500 ms; accept and say so.
- **[4-L3]** D — ADR-020 (the person's own token, never a service account) and ADR-025 (tenant scoping at the application layer) are the governing ADRs and are not named.
- **[4-L4]** C — `readAt` has no definition on a cached result (read time or request time); gac-s10b2a will record it.
- **[4-L5]** C — AC15 asserts six states in one test; make it a table with the expected field set per row.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold |
| Completeness | 3 | PASS at the threshold |

## Feasibility, sizing, isolation

Reader design is feasible: root listing with an empty path builds `.../contents/`; 404 gives `ArtefactNotFoundError`; a symlink or submodule has no `content`, so `.replace` throws `TypeError` (as stated); `GITHUB_API_BASE` is read at load (line 10); `setFetchRepoPath` is wired only outside test mode. 15 ACs, one pass. Isolation is by `product_id` and `tenant_id`; see 4-M5.

## Readiness for /test-plan

Ready after named edits: 4-M1, 4-M2, 4-M3, 4-M4, 4-M5.

## Summary

0 HIGH, 5 MEDIUM, 5 LOW. **Outcome:** PASS.
