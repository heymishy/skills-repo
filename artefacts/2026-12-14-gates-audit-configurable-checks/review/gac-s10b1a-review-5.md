# Review Report: gac-s10b1a (resolver and reader) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 3 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 failures with no class | RESOLVED | Class `lookup-failed`, unclassified errors are `fetch-failed`; AC9 second row, AC17. Real code: `response.json()` on a non-JSON 200 is not wrapped (artefact-fetcher.js 53 to 70), so the catch-all is needed and right. |
| 4-M2 missing pool fail-open | RESOLVED | AC4 (local mode only when `DATABASE_URL` unset) and AC17 (pool unwired with it set). |
| 4-M3 test-mode order, eight tests | RESOLVED | "Order" bullet names the eight files (all exist); AC14. New conflict with AC16 (5-M2). |
| 4-M4 floors and modes source, loader notices | RESOLVED | Object bullet names `loadPlatformFloors()`; AC19. |
| 4-M5 tenant identity | PARTLY | AC18 added, but the resolver cannot express it (5-M1). |

## HIGH

None.

## MEDIUM

- **[5-M1]** C / E — AC18 cannot be built against the stated signature. `resolveTenantRules({ pool, tenantId, productId, token, login })` takes one `tenantId`, but AC18 needs the journey's and the session's tenant ids (null fallback; refuse when both present and different). Also the refusal is "`product-not-found` with the event reason `tenant-mismatch`", yet AC15 fixes the result to "exactly the fields named" and none carries an event reason (`reason` is for `malformed` only). Scenario: the builder puts the check in the handler (then `handlePostStories` of gac-s10b1c needs it again) or invents a field. Also a cross-tenant attempt surfaces as 503 "tell your platform team". Fix: pass `journeyTenantId` and `sessionTenantId` to the resolver, say that the logged event carries `reason: 'tenant-mismatch'` while the result stays `unreadable`/`product-not-found`, and decide whether that attempt should be a 404 rather than 503.
- **[5-M2]** C — Precedence of `no-product` against `not-read-test-mode`. AC14: in test mode with no reader, "no query is made, the state is `not-read-test-mode`". AC16: no `productId` gives `no-product`. A journey with no `productId` in test mode with no reader satisfies both. gac-s10b2a AC12 (fake database, no reader, `not-read-test-mode`) and most existing tests use such journeys. Fix: state the order (recommend test-mode shortcut first, so existing tests keep their old behaviour).
- **[5-M3]** C — The reader interface has four outcomes and no way to check reachability alone. gac-s10b1b needs a per-person "root listing with the person's own token" on a cache hit (AC7 to AC9, AC16, AC18 there). `readTenantRulesFile` cannot do that without re-reading the file. Add the second operation here (for example `checkRepositoryReadable({ owner, repo, token, deadline })` with the same classes and its own `set...` seam) so the cache story has something to inject and count.

## LOW

- **[5-L1]** C — AC11 holds two outcomes (the timeout path and the `cause === 'timeout'` mapping); a timing bound of 1750 ms on a 1500 ms deadline can flake under load; allow a retry or widen.
- **[5-L2]** C — AC15 fixes the object fields but not the values of `hash` and `schemaVersion` for states that never read (`no-product`, `no-repository`, `not-read-test-mode`); say `hash: 'none'`, `schemaVersion: null` (gac-s10b2a AC5 records `none`).
- **[5-L3]** C — A `too-large` file produces `malformed` without a hash; say `hash` is `none` there too, or that the listing size is not hashed.

## Sizing, readiness

19 ACs: two new modules (resolver, reader), a fake-database query, one adapter mapping line and an audit of eight tests. One builder can do it in one pass but at the upper limit; build the reader first (AC7 to AC13 against the fake server) then the resolver. If it must be cut, the cut is reader (AC7 to AC13) against resolver (AC1 to AC6, AC14 to AC19). Ready for /test-plan after 5-M1 to 5-M3.

## Summary

0 HIGH, 3 MEDIUM, 3 LOW. **Outcome:** PASS.
