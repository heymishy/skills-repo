## Story: Resolve a product's repository for its own tenant and read its rule file through the repository connection

**Story ID:** gac-s10b1a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **have the platform find my own product's repository and read my organisation's rule file from it with my own sign-in**,
So that **our rules are read from our own repository, never from another organisation's, and every way the read can fail is named**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It reads the file through the existing product repository connection without a second connection and classifies every outcome, so later stories can refuse instead of defaulting.

## Architecture Constraints

- **Owner decisions (decisions.md, 2026-12-18).** The signed-in person's own token reads the file (option 2 of `review/gac-s10b-review-1.md`). A repository that is configured but unreadable, and a malformed file, both refuse the move on; only "no connected repository" and "repository readable, no file" mean the platform values apply. A last known good copy and a stored product-level credential are not part of this decision.
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`); the text is interpreted only by `interpretTenantRules` (gac-s10a1). ADR-012 (architecture decision record 12: vendor-specific access behind an adapter): this story reuses the existing product repository connection (the `repo_provider`, `repo_owner` and `repo_name` columns in `src/web-ui/modules/product-repo.js` and the repository path adapter in `src/web-ui/adapters/artefact-fetcher.js`) and builds no second connection.
- **Isolation: the lookup is by `journey.productId` and `journey.tenantId`, never by feature slug.** `ownerRepoForFeature` in `src/web-ui/adapters/export-data-source.js` selects by feature slug with no tenant condition. This story adds `getProductRepoForTenant(pool, tenantId, productId)` in `src/web-ui/modules/product-repo.js`: `SELECT repo_provider, repo_owner, repo_name FROM products WHERE product_id = $1 AND tenant_id = $2` (the table's key column is `product_id`). The in-memory `src/web-ui/adapters/fake-test-db.js` must understand this query. `ownerRepoForFeature` is not called.
- **Provider.** A row with owner and name set and `repo_provider` null is treated as GitHub (rows created before the column was populated; the connection flow supports only GitHub). A non-null `repo_provider` other than `github` is refused as `provider-unsupported`: the adapter calls only the GitHub API, a known limitation and not a decision.
- **The resolved rules object, named once.** `resolveTenantRules({ pool, journeyTenantId, sessionTenantId, productId, token, login, log })` (`log` is an optional function taking one event object and is the logging seam; its default writes the event to the server log as one JSON line) in `src/web-ui/modules/tenant-rules.js` (two tenant inputs: the journey's and the session's) returns `resolvedRules = { state, class, reason, hash, schemaVersion, settings, floors, rejections, notRecognised, notices, note, readAt, appliedToVerdict }`. `state` is `no-product`, `no-repository`, `no-file`, `file`, `malformed`, `unreadable` or `not-read-test-mode`; `class` is set only for `unreadable` (one of `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `product-not-found`, `provider-unsupported`, `lookup-failed`, `tenant-mismatch`); `reason` only for `malformed`; `settings` is `null` for `malformed` and `unreadable` and the platform values otherwise; `floors` is the platform floors from `loadPlatformFloors()` (so the web failure sentence can name the platform minimum); `hash` is `none` and `schemaVersion` null for every state that never read a file (`no-product`, `no-repository`, `not-read-test-mode`, `no-file`, `unreadable`) and for a `malformed` result from a too-large file; `notices` holds the interpretation notices and the loader notices `floors-unreadable` and `modes-unreadable`; `readAt` is the time of the read that produced the text in epoch milliseconds (a cached result keeps its original time) and `null` for states that never read; `rejections` and `notRecognised` are empty lists and `note` is `null` for every state that did not interpret a file; `notices` is an empty list for non-reading states except any loader notices; `appliedToVerdict` is `false` and is set `true` by gac-s10c1a when settings are handed to a validator. Every later story uses this object and no other. The platform floors and modes it passes to `interpretTenantRules` come from `loadPlatformFloors()` (gac-s10a2), read from the platform install.
- **Order of answers (stated once).** (1) `NODE_ENV=test` with no reader wired: `not-read-test-mode`, before any query and before the no-product check, so existing tests, most of which have journeys with no `productId`, keep their behaviour; (2) the tenant check; (3) `no-product`; (4) the product lookup and the rest. **States.** `no-product`: a journey with no `productId` (`handlePostJourney` never sets it): the platform values apply, no network call, a state distinct from `no-repository`, recorded (gac-s10b2a) and shown (gac-s10b2b); making a product required for a new journey is a named follow-on story, not part of this group. `no-repository`: a product row with no `repo_owner` or `repo_name`, or local mode (no pool wired and `DATABASE_URL` unset). `product-not-found`: a `productId` that is not a product of the journey's tenant. `lookup-failed`: `pool.query` throws, or no pool is wired while `DATABASE_URL` is set (a platform wiring defect, never `no-repository`). Pool: the handler's own `pool` argument, otherwise `getDbPool()` of `export-data-source.js`. **Tenant identity:** the tenant is `journeyTenantId || sessionTenantId`; when both are present and differ the result is `unreadable` with class `tenant-mismatch` (its own class and HTTP status, not a platform fault; the logged event carries `reason: 'tenant-mismatch'`), and a confirm posted for another tenant's journey never reads that tenant's product; when neither is present it is `product-not-found`.
- **The reader interface: two injectable operations.** `readTenantRulesFile({ owner, repo, token, deadline })` in `src/web-ui/adapters/tenant-rules-reader.js`, set with `setReadTenantRulesFile(fn)` (the real implementation is exported from the same module as `realReadTenantRulesFile({ owner, repo, token, deadline })`, the one `wireTenantRulesReader()` wires; `deadline` is an absolute time in epoch milliseconds, `Date.now() + 1500` at the start of the read), returns `{ outcome: 'text', text }`, `{ outcome: 'no-file' }`, `{ outcome: 'too-large' }` or `{ outcome: 'unreadable', class }`. `checkRepositoryReadable({ owner, repo, token, deadline })` in the same module, set with `setCheckRepositoryReadable(fn)` (real implementation `realCheckRepositoryReadable({ owner, repo, token, deadline })`, exported from the same module), lists the repository root (empty path) with the given token and returns `{ outcome: 'readable' }` or `{ outcome: 'unreadable', class }` with the same classes; it is the operation the per-person check of gac-s10b1b injects and counts. The real file read has two steps over the wired `getFetchRepoPath()`. Step 1 fetches `governance/tenant-rules.json`. On `ArtefactNotFoundError` only, step 2 calls `checkRepositoryReadable`: `readable` means the repository is readable and there is no file (`no-file`); a second not found means the repository is invisible to this token (GitHub answers 404 for a private repository the token cannot see): `unreadable`, `repository-not-visible`. An `ArtefactFetchError` is `fetch-failed` unless its `cause` is `timeout` (class `timeout`); any other error the adapter does not classify (for example a `SyntaxError` from a 200 answer with a non-JSON body) is also `fetch-failed`; a folder (array result) or a `TypeError` (symbolic link or submodule) is `not-a-file`; the unwired stub's throw is `reader-not-wired`. The abort timer is cleared once headers arrive, so a slow body can exceed 1500 milliseconds; accepted. `realFetchRepoPath` with an empty path requests `.../contents/` and an empty repository (no commits) answers 404, so it shows as `repository-not-visible`.
- **A file over 1 MB.** GitHub returns it as empty text, which gac-s10a1 would call "empty". When the file fetch returns empty text the reader lists the `governance` folder and checks the entry's `size`: over 1048576 bytes gives `too-large`, which `resolveTenantRules` reports as `malformed` with the reason `the file is over 1 MB and cannot be read`; otherwise the empty text goes to gac-s10a1 (`the file is empty`). The listing mapping in `realFetchRepoPath` (`src/web-ui/adapters/artefact-fetcher.js`) gains the entry's `size` field, a backward compatible one-line change and a named touchpoint.
- **One total budget.** An uncached read has one deadline of 1500 milliseconds from its start across all its requests (the platform's rule checks may add at most 2 seconds to a stage confirmation; the artefact commit is outside it). `realFetchRepoPath(owner, repo, path, token, timeoutMs)` applies `timeoutMs` per request, so the reader passes `deadline - now()` before each request, starts no request when nothing remains, and calls the wired function through `getFetchRepoPath()` with five arguments (the four-argument wrapper cannot carry it). A test double wired with `setFetchRepoPath` ignores `timeoutMs`, so the timeout test uses a slow local fake GitHub server.
- **Injectable adapter rule (CLAUDE.md D37), split across two stories.** Part 1 (the unwired default throws `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.`; `checkRepositoryReadable` throws `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.`) and part 3 (the implementation plan names the wiring as its own task) are here; part 2 (an acceptance criterion for the wiring in `server.js`) and part 4 (the two-tenant behavioural wiring test) are gac-s10b1c1.
- **Order, so existing tests keep passing.** In `NODE_ENV=test` with no reader wired, `resolveTenantRules` answers `not-read-test-mode` before any query. Eight existing tests drive `handlePostGateConfirm` with a `productId` and hand-rolled pools whose `query` answers only the old SQL and returns no rows for the new products query: `tests/check-acdg-s1-commit-guard.js`, `check-acdg-s2-durability-signal.js`, `check-das-s1-commit-artefact-git-fallback.js`, `check-dcuf-s1-github-commit-real-completion-point.js`, `check-jrf-s2-register-product-feature-journeys.js`, `check-s3.3-advisory-wip-limits.js`, `check-wsap-s3-multi-story-commit-and-no-review-rerun.js` and `check-wsd-s4-pipeline-state-owner-repo-resolution.js`. They are touchpoints to audit at test-plan time: several set no `NODE_ENV`, so for a checked stage they must either wire a reader and a pool that answers the new query or set test mode.
- **Test mode.** In `NODE_ENV=test` with no reader wired `resolveTenantRules` returns `not-read-test-mode` with the platform values; when a test wires a reader with `setReadTenantRulesFile` it is used. Outside test mode an unwired reader gives `unreadable`, `reader-not-wired`.
- **Mock shapes.** Doubles use the real shapes: file text as a string; a folder as an array of `{ name, path, type, size }`; `new ArtefactNotFoundError(featureSlug, artefactType)` (two arguments) for 404; `new ArtefactFetchError(message, cause)` for other failures; a `TypeError` for a symbolic link. The test plan reads the real wiring in `server.js` first (`setFetchRepoPath(realFetchRepoPath)` is wired only when `NODE_ENV !== 'test'`).
- ADR-020 (the person's own token, never a service account) and ADR-025 (tenant scoping at the application layer) govern this story. Tenant isolation (product constraint 4); the token is `req.session.accessToken` and never appears in a key, log or message; the command line and CI have no session token and do not use this reader. Reasons for `malformed` come from gac-s10a1 and never echo file content.

## Dependencies

- **Upstream:** gac-s10a1, gac-s10a2; gac-s4 (done)
- **Downstream:** gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s18 (reuses the reader), gac-s19 (needs text, hash and schema version)

## Acceptance Criteria

**AC1:** Given a product with a connected repository holding `governance/tenant-rules.json`, When `resolveTenantRules` runs, Then the adapter is called once with the product's owner, repository, the person's token and a deadline, and the result has state `file` and the settings from `interpretTenantRules`.

**AC2:** Given two tenants, each with its own product id (the surrounding data may share a feature slug, which the resolver never consults), When each resolves, Then each gets its own product's owner and repository from `getProductRepoForTenant`, the recorded SQL contains no `feature_slug`, and neither ever receives the other's.

**AC3:** Given a `productId` for which the tenant-scoped query returns no row, When it resolves, Then the state is `unreadable` with class `product-not-found` and no platform value is applied.

**AC4:** Given a product row with no repository owner or name, and in a second row local mode with no pool wired and `DATABASE_URL` unset, When it resolves, Then the state is `no-repository`, the platform values apply, no network call is made and no exception is thrown.

**AC5:** Given a product with owner and name set and a null `repo_provider`, When it resolves, Then the read proceeds as for GitHub.

**AC6:** Given a `repo_provider` of `gitlab`, When it resolves, Then the state is `unreadable` with class `provider-unsupported` and no network call is made.

**AC7:** Given a readable repository (the root listing succeeds) with no rule file, When it resolves, Then the state is `no-file` and the platform values apply.

**AC8:** Given a repository the token cannot see (the file fetch and the root listing both answer not found), When it resolves, Then the state is `unreadable` with class `repository-not-visible`.

**AC9:** Given the file fetch fails (one table row each) with an `ArtefactFetchError` (401, 403, 5xx or rate limit), with an error the adapter does not classify (a `SyntaxError` from a non-JSON 200 body), and with an `ArtefactFetchError` whose `cause` is `timeout`, When it resolves, Then the class is `fetch-failed`, `fetch-failed` and `timeout` respectively.

**AC10:** Given the file path holds a folder, or the adapter throws a `TypeError`, When it resolves, Then the class is `not-a-file`.

**AC11:** Given a slow local fake GitHub server that answers not found to the file request after 900 milliseconds and then takes a further 900 milliseconds for the root listing, When an uncached read runs, Then the second request is given only the remaining budget, the read ends within 2000 milliseconds (1500 plus a stated 500 tolerance for load), and the class is `timeout`.

**AC12:** Given a file of 1,200,000 bytes (the fake server returns empty text and a listing entry with that size), When it resolves, Then the state is `malformed` with the reason `the file is over 1 MB and cannot be read`.

**AC13:** Given the reader or `checkRepositoryReadable` is unwired and `NODE_ENV` is not `test`, When it resolves, Then the state is `unreadable` with class `reader-not-wired`, and the unwired stubs throw their stated messages when called.

**AC14:** Given `NODE_ENV=test` and no reader wired, When it resolves (even with a `productId` whose product query would return no row), Then no query is made, the state is `not-read-test-mode` and the platform values apply; and Given a test wires a reader, Then it is used.

**AC15:** Given each of the seven states `no-product`, `no-repository`, `no-file`, `file`, `malformed`, `unreadable`, `not-read-test-mode` (one table row each with its expected field set), When `resolveTenantRules` returns, Then the object has exactly the fields named above, `class` set only for `unreadable`, `reason` only for `malformed`, `settings` null for `malformed` and `unreadable`, `hash` `none` and `schemaVersion` null for the states that never read a file, `rejections` and `notRecognised` empty lists, `note` null, `readAt` a number for states that read and `null` otherwise, and `floors` present in every row.

**AC16:** Given a journey with no `productId`, When it resolves, Then the state is `no-product`, the platform values apply, no query and no network call are made, and the state is not `no-repository`.

**AC17:** Given `pool.query` throws, and in a second row no pool is wired while `DATABASE_URL` is set, When it resolves, Then the state is `unreadable` with class `lookup-failed` and no exception leaves the resolver.

**AC18:** Given `journeyTenantId` null and `sessionTenantId` present, When it resolves, Then the session tenant is used; and Given both present and different, Then the result is `unreadable` with class `tenant-mismatch`, no read is made, and the `log` function receives one event whose `reason` is `tenant-mismatch`.

**AC19:** Given a corrupt platform floors file and a corrupt modes file, When `resolveTenantRules` returns a `file` or `no-file` result, Then its `notices` contain `floors-unreadable` and `modes-unreadable`.

## Out of Scope

- Caching, refresh and per-person reachability (gac-s10b1b); the confirm-path refusal (gac-s10b1c1); the board relay, the journey page and the two-tenant wiring test (gac-s10b1c2).
- Recording and screens (gac-s10b2a, gac-s10b2b); applying settings to verdicts (gac-s10c stories).
- A second repository connection, a stored credential, a last known good copy; non-GitHub providers (refused, a known limitation).

## NFRs

- **Performance:** An uncached read has one 1500 millisecond deadline across both requests.
- **Security:** Tenant-scoped lookup; no token, raw path or file text in logs or messages.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Not applicable here; recording is gac-s10b2a.

## Complexity Rating

**Rating:** 3
**Reason:** A tenant-scoped resolver, a two-step adapter with classification and one deadline, a named result object that three later stories depend on.
**Scope stability:** Unstable (it depends on the existing connection being able to list the repository root and the governance folder)

## Review findings answered

Run 1 (`review/gac-s10b-review-1.md`): 1-H1 (whose token) and 1-H2 (no state for unreadable): the owner decisions, the states and AC3, AC6 to AC13. 1-M3 (unit of lookup): AC2 to AC4. 1-M6 (timeout): AC11. 1-M8 (mock shapes): the mock shapes bullet. 1-L1, 1-L2: upstream and abbreviations corrected.
Run 2 (`review/gac-s10b-review-2.md`): 2-M1 (resolver not tenant scoped): the isolation bullet and AC2, AC3. 2-M4 (budget across two requests, timeout cause): AC11. 2-M5 (two adapters, test mode, ordering): the reader interface, AC13, AC14 (the fake server ordering constraint is in gac-s10b1c1). 2-L1 (non-GitHub provider): AC5, AC6.
Run 3 (`review/gac-s10b1-review-3.md`): 3-H1 (relay has no pool): `getDbPool()` fallback, AC4, and the relay tests in gac-s10b1c2. 3-H2 (size): split in three. 3-M1 (wrong column, null provider): the isolation and provider bullets, AC5, AC6. 3-M6 (resolved rules object undefined): the named object and AC15. 3-M7 (large file reason): the 1 MB bullet and AC12. 3-L2 (tolerance undefined): 1750 milliseconds. 3-L5 (ADR-012 and non-GitHub): stated as a known limitation. 3-M2 to 3-M5: gac-s10b1b and gac-s10b1c1.
Run 4 (`review/gac-s10b1a-review-4.md`): 4-M1 (failures with no class): `lookup-failed`, the unclassified-error rule, AC9, AC17. 4-M2 (missing pool fail-open in production): `no-repository` only when `DATABASE_URL` is unset, AC4, AC17. 4-M3 (order of test-mode shortcut and lookup; eight existing tests): the order bullet naming the eight tests and AC14. 4-M4 (named source of floors and modes; loader notices reach `resolvedRules`): the object bullet and AC19. 4-M5 (tenant identity): the tenant paragraph and AC18. Owner decision: the `no-product` state, AC16. 4-L1 (AC11 first request answers not found): AC11. 4-L2 (slow body exceeds the timer): accepted in the reader bullet. 4-L3 (ADR-020, ADR-025): named. 4-L4 (`readAt`): defined. 4-L5 (AC15 as a table): AC15. This story now has 19 acceptance criteria; if the test plan finds it too large, the natural cut is resolver (AC2 to AC6, AC16 to AC18) against reader (AC7 to AC13).
Run 5 (`review/gac-s10b1a-review-5.md`): 5-M1 (resolver cannot express the tenant rule; mismatch is 503): the resolver takes `journeyTenantId` and `sessionTenantId`; `tenant-mismatch` is its own class and the logged reason, with HTTP 404 in gac-s10b1c1; AC18. 5-M2 (`no-product` against `not-read-test-mode`): "Order of answers" states test mode first. 5-M3 (no operation for the reachability listing): `checkRepositoryReadable` and `setCheckRepositoryReadable`, AC13. 5-L1 (AC11 two outcomes, flaky bound): the `cause` mapping moved into AC9 and the bound widened to 2000 milliseconds. 5-L2, 5-L3 (values of `hash` and `schemaVersion`): stated and asserted in AC15. PARTLY item 4-M5 (tenant identity): now expressible and tested. Floors in `resolvedRules`: the `floors` field.
Run 6 (test plan, `test-plans/gac-s10b1a-test-plan.md`): the real implementations are named `realReadTenantRulesFile` and `realCheckRepositoryReadable`; `deadline` is absolute epoch milliseconds; the logging seam is the optional `log` argument (AC18); the values of `rejections`, `notRecognised`, `note`, `readAt` and `notices` are pinned (AC15); the second stub message is written out; AC2 no longer speaks of a feature slug.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
