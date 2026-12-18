## Story: Cache the organisation's rule file per organisation and repository, and let a person refresh it

**Story ID:** gac-s10b1b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **have my rule file read once and reused for five minutes, refresh it on demand, and never be shown a colleague's cached copy when my own sign-in cannot read the repository**,
So that **stage confirmations stay fast and one person's access can never hide another person's lack of it**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It keeps the read inside the time budget on a busy path while keeping the owner's rule that an unreadable repository is refused for the person who cannot read it.

## Architecture Constraints

- ADR-013 and ADR-012 as in gac-s10b1a. The cache wraps `resolveTenantRules` (gac-s10b1a) in `src/web-ui/modules/tenant-rules-cache.js`.
- **Where the cache sits.** The cache wraps the reader calls inside `resolveTenantRules` (gac-s10b1a), after the product lookup, because the key needs the owner and repository the lookup finds. The product query is tenant-scoped, cheap and not cached, so it runs on every resolve. There is one exported entry point, `resolveTenantRules`, and the handler, `handlePostStories` and the relay path all call it; "through the cache" means through this internal wrap. The per-person reachability check calls the injectable `checkRepositoryReadable` (gac-s10b1a), so tests count its calls.
- **What is cached.** Per key: the normalised text, its hash, the state (`file`, `no-file` or `malformed`), the schema version and the read time. Effective settings are recomputed from the text on every use. The key is `JSON.stringify([tenantId, productId, owner, repo, path])`. Entries live 5 minutes on an injectable clock (`setClock(fn)`). Only a completed read is cached, including one that finds a malformed file (a stable fact about the text, kept until expiry or refresh). An `unreadable` result is never cached and never replaces a cached entry, from a normal read or a refresh. Concurrent misses for one key share one file read (single flight), but the shared read is only of the file text: a waiter never inherits the first caller's reachability or result. After the shared read each waiter runs the cache-hit path (reachability record, else one root listing with its own token); a shared `unreadable` result is not handed to waiters, and each waiter retries once with its own token. Any read made for a caller uses that caller's token.
- **One person's access never hides another's lack of it.** The cache holds file text for the organisation; it does not prove the current person can read the repository. A per-person reachability record, keyed `JSON.stringify([tenantId, productId, owner, repo, login])`, holds the time this person's token last succeeded in reading the repository (the file fetch or the root listing) and is valid 60 seconds on the injectable clock. On a cache hit, a person with no valid record triggers one call to `checkRepositoryReadable` (the root listing) with their own token inside the 1500 millisecond budget: a failure makes the result `unreadable` for that person (the move on is refused, gac-s10b1c1) even though the file is cached; a success writes the record. The note and the file text are returned only to a person with a valid record. A person whose reachability check fails is told `unreadable`, with the class of the listing failure (`repository-not-visible` for a 404, `fetch-failed`, `timeout`), and sees no cached content. An empty login never writes or reads a record (the check always lists), so a session with no login cannot vouch for others. Cost: at most one extra GitHub request per person per product per minute.
- **Lag, stated honestly.** A confirmation can use a copy up to 5 minutes old in either direction: a file added or a number raised can take up to 5 minutes to apply (a cached `no-file` is the likeliest case), and a file removed or loosened up to 5 minutes to stop applying. A person on the same server also waits until a refresh is pressed or the entry expires. With several server machines the cache is per process, a refresh reaches one machine, and two machines can serve different versions for up to 5 minutes; the recorded hash (gac-s10b2a) says which was used. Accepted, recorded in decisions.md.
- **Refresh route responses (the gates view of gac-s10b2b depends on these).** On every outcome below the route answers a 303 redirect to `/gates?product=<id>&refresh=<outcome>`, except where stated: success `refresh=ok`; too soon `refresh=too-soon`; failed refresh `refresh=failed&class=<class>` (the class is one of the fixed class names, validated against that list and never echoed raw; the cached entry stays); a product with no repository `refresh=no-repository`; a missing or invalid CSRF token: the existing `csrfGuard` rejection, unchanged; a product id that is not a UUID, or a product of another tenant: 404 with no redirect; a viewer: the existing `requireNonViewer` response. It is never 403 except those existing rejections.
- **Refresh route.** A state-changing POST `/gates/rules/refresh` guarded by `_csrf.csrfGuard` as `handlePostGateConfirm` is. Any signed-in person of the tenant may refresh a product of their own tenant; the product id must be a UUID of a product of that tenant, otherwise 404 (a product of another tenant answers the same 404, never revealing it exists). A refresh re-reads at once, limited to one refresh per product per 30 seconds. A failed refresh leaves the cached entry in place and does not start the 30-second window. Refresh requires the same non-viewer role as gate-confirm (`requireNonViewer` in `server.js`); a viewer is refused as gate-confirm refuses a viewer. The handler is `handlePostRulesRefresh` in `src/web-ui/routes/gates.js` and the product id arrives in the form field `product`. The 30-second window uses the injectable clock (`setClock`), and `resetRulesCache()` exported from `tenant-rules-cache.js` empties the cache and the reachability records for tests. The real reader and listing are `realReadTenantRulesFile` and `realCheckRepositoryReadable` (gac-s10b1a). The button and its notices are drawn by gac-s10b2b; until that story ships there is no button, and nothing in gac-s10b1c1 tells a person to press one.
- The deadline uses the real clock, not `setClock`, so deadline tests use the fake server (gac-s10b1a). The likely later replacement for the per-person check is a conditional request on the file with the cached validator (it gives access check and freshness together; 304 answers do not count against GitHub's rate limit) but needs the reader to expose headers: noted, not a change now. Tenant isolation (product constraint 4) and MC-SEC-01 (mandatory security constraint on unsanitised text). Touchpoints: the route is registered in `src/web-ui/server.js` and handled in `src/web-ui/routes/gates.js`.

## Dependencies

- **Upstream:** gac-s10b1a
- **Downstream:** gac-s10b1c1, gac-s10b2b, gac-s10c4a

## Acceptance Criteria

**AC1:** Given a read under 5 minutes old on the injected clock, When the same product is resolved again by the same person, Then the adapter is not called for the file.

**AC2:** Given the clock has moved past 5 minutes, When the product is resolved, Then the adapter is called again.

**AC3:** Given an `unreadable` result, When the product is resolved again, Then the adapter is called again.

**AC4:** Given a malformed result was read, When the product is resolved again within 5 minutes, Then the cached malformed result is served without a new file fetch.

**AC5:** Given ten concurrent resolutions for one key on a cold cache by people who can read the repository, When they run, Then the file adapter is called once.

**AC6:** Given two tenants on the same repository, and tenant and repository names that would concatenate to the same string, When each is resolved, Then each has its own cache entry and key.

**AC7:** Given a colleague with repository access has warmed the cache and a person whose token cannot read the repository, When that person resolves the product with `checkRepositoryReadable` answering each of not found, 5xx and timeout (one table row each), Then the state is `unreadable` with class `repository-not-visible`, `fetch-failed` and `timeout` respectively, and the result carries no text, note or settings.

**AC8:** Given a person whose reachability record is under 60 seconds old, When they resolve again, Then no root listing is made.

**AC9:** Given a person who passed the reachability check, When they resolve a cached product, Then the result carries the note and settings.

**AC10:** Given a cached read, When a signed-in person of the tenant POSTs refresh with a valid CSRF token, Then the repository is read again at once and the entry is replaced.

**AC11:** Given a refresh less than 30 seconds after the last for the product, When it is posted, Then nothing is read and the response is the 303 redirect to `/gates?product=<id>&refresh=too-soon`.

**AC12:** Given a cached good entry, When a refresh fails, Then the cached entry is still served unchanged.

**AC13:** Given a refresh POST with no valid CSRF token, When it is received, Then it is rejected and nothing is read.

**AC14:** Given a refresh POST whose product id is not a UUID, When it is received, Then the answer is 404, no query is made and nothing is read.

**AC15:** Given a person with the viewer role, When they POST refresh, Then it is refused as gate-confirm refuses a viewer and nothing is read.

**AC16:** Given ten concurrent resolutions of a warm cache where the first caller's token cannot read the repository and nine colleagues' tokens can, When they run, Then the first caller is `unreadable` and the nine are not refused (each runs its own reachability check).

**AC17:** Given a shared read that ended `unreadable` for the first caller, When waiters resume, Then each waiter retries once with its own token; a retry that succeeds stores its entry and a later waiter is served from that entry after its own reachability check, and when a retry fails nothing is stored and the next waiter reads again; each result is its own.

**AC18:** Given a session with an empty login, When it resolves a cached product twice, Then a root listing is made both times and no reachability record is written or read.

**AC19:** Given a refresh that fails, When another refresh is posted immediately, Then it is not refused as too soon (a failed refresh does not start the window).

**AC20:** Given a refresh POST for a product of another tenant, When it is received, Then the answer is 404, exactly one tenant-scoped product query runs, and nothing is read.

**AC21:** Given each refresh outcome (one table row each: success, too soon, failed refresh, product with no repository), When the route answers, Then it is a 303 redirect to `/gates?product=<id>&refresh=ok`, `refresh=too-soon`, `refresh=failed&class=<class>` and `refresh=no-repository` respectively.

## Out of Scope

- Resolving and reading (gac-s10b1a); the refusal on the confirm path (gac-s10b1c1); the refresh button and notices (gac-s10b2b).
- A negative cache for `unreadable` results; a shared cache across server machines; a last known good copy.

## NFRs

- **Performance:** A cached read with a valid reachability record adds under 50 milliseconds.
- **Security:** Tenant isolation including key collisions; CSRF guarded refresh; no token in key or value.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Not applicable here.

## Complexity Rating

**Rating:** 3
**Reason:** A cache with single flight, per-person reachability, a rate limited state-changing route and several isolation tests, on a path that runs at every checked confirmation.
**Scope stability:** Stable

## Review findings answered

Run 1: 1-M1 (cache semantics): all bullets and AC1 to AC6, AC10 to AC12. 1-L4 (key collision): AC6.
Run 2: 2-M2 (tightening never lags is false): the lag paragraph. 2-M7 (CSRF, cross-tenant): AC13, AC14. 2-L6 (single flight): AC5.
Run 3 (`review/gac-s10b1-review-3.md`): 3-M4 (shared cache hides a person's lack of access, note shown to people without access): the reachability paragraph and AC7 to AC9. 3-L1 (same-server wait): the lag paragraph. 3-L4 (refresh id not validated): AC15. 3-H2 (size): split. 3-M5 (who draws the button): gac-s10b2b draws it, stated in the refresh paragraph.
Run 4 (`review/gac-s10b1b-review-4.md`): 4-M1 (single flight shares one person's token): the single flight rule and AC5, AC16, AC17. 4-M2 (class when the reachability listing fails): AC7. 4-M3 (empty login collapses to one key): AC18. 4-L1 (failed refresh and viewer): AC15, AC19. 4-L2 (per-person check weaknesses, conditional request as likely replacement): noted in the paragraph. 4-L3 (whose token the second read uses): the caller's, stated. 4-L4 (deadline uses the real clock): stated.
Run 5 (`review/gac-s10b1b-review-5.md`): 5-M1 (the cache cannot wrap the resolver from outside): "Where the cache sits" and the one entry point `resolveTenantRules`. 5-M2 (which injectable counts the root listings): `checkRepositoryReadable`. 5-M3 (AC14's first row cannot pass): AC14 is the non-UUID row only; the other tenant's product is AC20 with one tenant-scoped query. 5-M4 (refresh responses unspecified): "Refresh route responses" and AC21. 5-L1 ("second read" referent): reworded. 5-L2 (AC7 two outcomes): a table. 5-L3 (a cached `no-file` hides a new file for up to 5 minutes on every machine): the lag paragraph says so; it is untested on a real two-machine deployment, to be said in the verification script.
Run 6 (test plan, `test-plans/gac-s10b1b-test-plan.md`): AC11 asserts the `refresh=too-soon` redirect, not a sentence; AC17's rule for a later waiter is stated; the handler name, the form field, the clock seam, the cache-reset seam and the real implementation names are pinned in the refresh bullet.
Answered rather than fixed: none. The per-person reachability record is a new rule for the owner to see (decisions.md).

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
