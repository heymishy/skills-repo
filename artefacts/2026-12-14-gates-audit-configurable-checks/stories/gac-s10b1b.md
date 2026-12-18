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
- **What is cached.** Per key: the normalised text, its hash, the state (`file`, `no-file` or `malformed`), the schema version and the read time. Effective settings are recomputed from the text on every use. The key is `JSON.stringify([tenantId, productId, owner, repo, path])`. Entries live 5 minutes on an injectable clock (`setClock(fn)`). Only a completed read is cached, including one that finds a malformed file (a stable fact about the text, kept until expiry or refresh). An `unreadable` result is never cached and never replaces a cached entry, from a normal read or a refresh. Concurrent misses for one key share one read (single flight).
- **One person's access never hides another's lack of it.** The cache holds file text for the organisation; it does not prove the current person can read the repository. A per-person reachability record, keyed `JSON.stringify([tenantId, productId, owner, repo, login])`, holds the time this person's token last succeeded in reading the repository (the file fetch or the root listing) and is valid 60 seconds on the injectable clock. On a cache hit, a person with no valid record triggers one root listing with their own token inside the 1500 millisecond budget: a failure makes the result `unreadable` for that person (the move on is refused, gac-s10b1c) even though the file is cached; a success writes the record. The note and the file text are returned only to a person with a valid record. A person whose reachability check fails is told `unreadable` and sees no cached content. Cost: at most one extra GitHub request per person per product per minute.
- **Lag, stated honestly.** A confirmation can use a copy up to 5 minutes old in either direction: a file added or a number raised can take up to 5 minutes to apply (a cached `no-file` is the likeliest case), and a file removed or loosened up to 5 minutes to stop applying. A person on the same server also waits until a refresh is pressed or the entry expires. With several server machines the cache is per process, a refresh reaches one machine, and two machines can serve different versions for up to 5 minutes; the recorded hash (gac-s10b2a) says which was used. Accepted, recorded in decisions.md.
- **Refresh route.** A state-changing POST `/gates/rules/refresh` guarded by `_csrf.csrfGuard` as `handlePostGateConfirm` is. Any signed-in person of the tenant may refresh a product of their own tenant; the product id must be a UUID of a product of that tenant, otherwise 404 (a product of another tenant answers the same 404, never revealing it exists). A refresh re-reads at once, limited to one refresh per product per 30 seconds. A failed refresh leaves the cached entry in place. The button and its notices are drawn by gac-s10b2b; until that story ships there is no button, and nothing in gac-s10b1c tells a person to press one.
- Tenant isolation (product constraint 4) and MC-SEC-01 (mandatory security constraint on unsanitised text). Touchpoints: the route is registered in `src/web-ui/server.js` and handled in `src/web-ui/routes/gates.js`.

## Dependencies

- **Upstream:** gac-s10b1a
- **Downstream:** gac-s10b1c, gac-s10b2b, gac-s10c4a

## Acceptance Criteria

**AC1:** Given a read under 5 minutes old on the injected clock, When the same product is resolved again by the same person, Then the adapter is not called for the file.

**AC2:** Given the clock has moved past 5 minutes, When the product is resolved, Then the adapter is called again.

**AC3:** Given an `unreadable` result, When the product is resolved again, Then the adapter is called again.

**AC4:** Given a malformed result was read, When the product is resolved again within 5 minutes, Then the cached malformed result is served without a new file fetch.

**AC5:** Given ten concurrent resolutions for one key on a cold cache, When they run, Then the file adapter is called once.

**AC6:** Given two tenants on the same repository, and tenant and repository names that would concatenate to the same string, When each is resolved, Then each has its own cache entry and key.

**AC7:** Given a colleague with repository access has warmed the cache and a person whose token cannot read the repository, When that person resolves the product, Then the state is `unreadable` for them and the result carries no text, note or settings.

**AC8:** Given a person whose reachability record is under 60 seconds old, When they resolve again, Then no root listing is made.

**AC9:** Given a person who passed the reachability check, When they resolve a cached product, Then the result carries the note and settings.

**AC10:** Given a cached read, When a signed-in person of the tenant POSTs refresh with a valid CSRF token, Then the repository is read again at once and the entry is replaced.

**AC11:** Given a refresh less than 30 seconds after the last for the product, When it is posted, Then nothing is read and the response says it was refreshed less than 30 seconds ago.

**AC12:** Given a cached good entry, When a refresh fails, Then the cached entry is still served unchanged.

**AC13:** Given a refresh POST with no valid CSRF token, When it is received, Then it is rejected and nothing is read.

**AC14:** Given a refresh POST for a product of another tenant, When it is received, Then the answer is 404 and nothing is read.

**AC15:** Given a refresh POST whose product id is not a UUID, When it is received, Then the answer is 404 and no query is made.

## Out of Scope

- Resolving and reading (gac-s10b1a); the refusal on the confirm path (gac-s10b1c); the refresh button and notices (gac-s10b2b).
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
Answered rather than fixed: none. The per-person reachability record is a new rule for the owner to see (decisions.md).

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
