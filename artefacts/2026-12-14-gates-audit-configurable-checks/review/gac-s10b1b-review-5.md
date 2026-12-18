# Review Report: gac-s10b1b (cache, reachability, refresh) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1b.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 4 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 single flight shares one token | RESOLVED (design) | Single-flight bullet: waiters run the cache-hit path after the shared read, a shared `unreadable` is not handed on, each retries once with its own token; AC5, AC16, AC17. The listing it relies on has no interface (5-M2). |
| 4-M2 class of the reachability failure | RESOLVED | AC7 asserts `repository-not-visible`, `fetch-failed`, `timeout` by listing failure. |
| 4-M3 empty login collapses the key | RESOLVED | "An empty login never writes or reads a record"; AC18. |

## HIGH

None.

## MEDIUM

- **[5-M1]** C / E — The cache cannot wrap `resolveTenantRules` from outside. The key is `[tenantId, productId, owner, repo, path]`, and owner and repo are found by the product lookup inside the resolver. gac-s10b1c AC1 says the handler calls `resolveTenantRules` "through the cache" and spies on "exactly once". Scenario: the builder wraps the whole resolver (then the key cannot be built, or the product query runs on every confirm and is uncached while the story claims one read), or wraps only the adapter call (then b1c's spy never sees the cache). Fix: say where the cache sits (around the reader call inside the resolver, after the product lookup) and name the one exported function the handler and `handlePostStories` call.
- **[5-M2]** C — The per-person check needs a function that gac-s10b1a does not provide (see gac-s10b1a 5-M3). AC7 to AC9, AC16 and AC18 count "root listings"; the story never says which injectable does them.
- **[5-M3]** C — AC14 cannot pass for its first row. For a product of another tenant, the tenant-scoped product query must run to learn there is no such product; "no query is made" holds only for the non-UUID row. Fix: split the rows ("no query" for the non-UUID row; "one tenant-scoped query, no read" for the other tenant's product).
- **[5-M4]** C — The refresh route's responses are unspecified. AC10 to AC12 and AC19 say "the repository is read", "the response says it was refreshed less than 30 seconds ago", but give no status, body or redirect, and gac-s10b2b AC8 and AC9 render "when the page returns". Missing: success, too soon, failed refresh, product with no repository, the CSRF failure status. Fix: one table of outcome, HTTP status and where the person lands (recommend a redirect to the gates view for that product with a one-time notice; never 403 except the existing CSRF rejection).

## LOW

- **[5-L1]** C — "The second read always uses the caller's own token" has no referent ("second read"); say "any read made for a caller uses that caller's token".
- **[5-L2]** C — AC7 holds two outcomes (the 404 row and the 5xx or timeout row); make it a table.
- **[5-L3]** D — The per-process cache means a `no-file` entry hides a file the owner just committed for up to 5 minutes for everyone on that machine; the lag paragraph says it. Nothing for the builder; flag for the verification script (a manual step on a real two-machine deployment is not possible, so say it is untested).

## Sizing, readiness

19 ACs: one module with three data structures (entries, reachability records, in-flight reads) and one route. Subtle rather than large; one builder can do it in one pass. Not advising a split; if one is wanted, the clean seam is the refresh route (AC10 to AC15, AC19) against the cache (AC1 to AC9, AC16 to AC18). Ready for /test-plan after 5-M1 to 5-M4.

## Summary

0 HIGH, 4 MEDIUM, 3 LOW. **Outcome:** PASS.
