**Superseded 2026-12-18 by gac-s10b1a, gac-s10b1b, gac-s10b1c1 and gac-s10b1c2 (split after review run 3; owner-approved).**

## Story: Read an organisation's rule file through the product repository connection, cache it, and refuse the move on when it cannot be read or is malformed

**Story ID:** gac-s10b1
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]

## User Story

As a **sceptical lead engineer**,
I want to **keep my organisation's rule file in my own repository, have the platform read it from there for my own product, and have the move on refused when it cannot tell what my rules are**,
So that **our rules are ours and nobody can step below them by lacking access, by an outage or by a typo in the file**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It brings the organisation's file into the platform without a second connection, never lets an unreadable or malformed file fall back to the platform's weaker values, and keeps one organisation's file and cache apart from another's.

## Architecture Constraints

- **Owner decisions (decisions.md, 2026-12-18).** (1) Option 2 of the reader options in `review/gac-s10b-review-1.md`: the signed-in person's own token reads the file, and a repository that is configured but unreadable is refused, not judged by the platform values. (2) A malformed file is refused the same way; nothing falls back silently. Only "no connected repository" and "repository readable, no file" mean the platform values apply. (3) Where the refusal sits: by the time the rules are read, the stage is already recorded complete and the artefact already committed (the chat-turn handler in `src/web-ui/routes/skills.js`, about lines 5913 to 6058, does both and sets `session._stageDone`); the move on to the next stage is what is refused, the wording the existing gac-s4 refusal uses. The read goes in `handlePostGateConfirm` in `src/web-ui/routes/journey.js` (about line 2605) outside the `if (!session._stageDone)` block, before `runAndRecord` (about line 2788) and before the definition-of-ready refusal call (about line 2807). It is not moved into `skills.js`, and `skills.js` is not a touchpoint. (4) A last known good copy and a stored product-level credential are not part of this decision.
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package): the text is interpreted only by `interpretTenantRules` (gac-s10a); this story fetches, classifies the read, caches and refuses.
- ADR-012 (architecture decision record 12: vendor-specific access behind an adapter): this story reuses the existing product repository connection (the product's `repo_provider`, `repo_owner` and `repo_name` columns in `src/web-ui/modules/product-repo.js` and the repository path adapter in `src/web-ui/adapters/artefact-fetcher.js`). It builds no second connection.
- **Isolation: the lookup is by `journey.productId` and `journey.tenantId`, never by feature slug.** `ownerRepoForFeature` in `src/web-ui/adapters/export-data-source.js` runs `SELECT product_id, tenant_id FROM journeys WHERE feature_slug = $1` with no tenant condition, so two tenants with the same slug could return the first row found. This story adds the tenant-scoped resolver `getProductRepoForTenant(pool, tenantId, productId)` in `src/web-ui/modules/product-repo.js` (`SELECT repo_provider, repo_owner, repo_name FROM products WHERE id = $1 AND tenant_id = $2`), called with the values the handler already holds, and does not call `ownerRepoForFeature`. A row that is not found for that tenant is a refusal (class `product-not-found`), never a default.
- **The states and classes.** A read ends in one of: `no-repository` (a journey with no `productId`, or a product row with no `repo_owner` or `repo_name`: platform values apply, no network call); `no-file` (platform values apply); `file` (settings from the function); `malformed` (refuse); `unreadable` (refuse) with a class: `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `product-not-found`, `provider-unsupported` (a `repo_provider` other than GitHub, because the adapter calls the GitHub API only). Reasons for `malformed` come from gac-s10a and never contain a key or value from the file.
- **The reader interface.** One injectable adapter, `readTenantRulesFile({ owner, repo, token, deadline })` in `src/web-ui/adapters/tenant-rules-reader.js`, set with `setReadTenantRulesFile(fn)`. It returns `{ outcome: 'text', text }`, `{ outcome: 'no-file' }` or `{ outcome: 'unreadable', class }`. Its real implementation does two steps with the wired repository path function (`getFetchRepoPath()`): first the file `governance/tenant-rules.json`; only on `ArtefactNotFoundError`, a listing of the repository root through the same function with an empty path (the listing is not a separate adapter; it is the second step of the reader). If the listing succeeds the repository is readable and there is no file (`no-file`); if it also answers not found the repository is invisible to this token (GitHub answers 404 for a private repository the token cannot see): `unreadable`, class `repository-not-visible`. Because `realFetchRepoPath` with an empty path builds `.../contents/` and a repository with no commits answers 404, a freshly connected empty repository shows as `repository-not-visible`, and the notice text (gac-s10b2) says "or is empty". Any other `ArtefactFetchError` is `fetch-failed` unless its `cause` is `timeout`, which is class `timeout`; an array result (a folder) or a `TypeError` (a symbolic link or submodule: `data.content.replace`) is `not-a-file`; the unwired stub's throw is `reader-not-wired`. Empty text, and a file over 1 MB (which GitHub returns as empty text), go to gac-s10a, which treats both as malformed.
- **One total budget.** An uncached read has one deadline of 1500 milliseconds from its start, across both requests (the platform's rule checks may add at most 2 seconds to a stage confirmation; the artefact commit is outside it). `realFetchRepoPath` applies `timeoutMs` per request, so the reader computes `deadline - now()` before each request and passes that remainder as `timeoutMs`, and does not start the second request when nothing remains. Passing 1500 to each request would allow 3000 and is wrong. The four-argument wrapper `fetchRepoPath` cannot carry the argument, so the reader calls `getFetchRepoPath()` with five arguments. An abort is an `ArtefactFetchError` with `cause === 'timeout'` and maps to its own class, `timeout`. A test double wired through `setFetchRepoPath` ignores `timeoutMs`, so the timeout test uses a slow local fake GitHub server.
- **Wiring (injectable adapter rule, CLAUDE.md D37, four parts).** (1) The unwired default throws `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.` (2) An explicit acceptance criterion requires the real implementation to be wired by the named function `wireTenantRulesReader()` in `src/web-ui/modules/tenant-rules-wiring.js`, which `server.js` calls when `NODE_ENV !== 'test'`. (3) The implementation plan names the wiring as its own task, separate from the reader and cache task. (4) The wiring test asserts behaviour: two tenants, two products, two repositories on a local fake GitHub server each read their own, different file and get different effective settings. Ordering constraint: `artefact-fetcher.js` reads `GITHUB_API_BASE_URL` when it is first loaded, so the test sets it before the first require (in a child process or a fresh module registry), calls `setFetchRepoPath(realFetchRepoPath)` itself (server.js wires it only outside test mode), then calls `wireTenantRulesReader()`. The fake server must serve the exact URL `.../contents/` for the listing.
- **Test mode.** In `NODE_ENV=test`, when no reader is wired the confirm and the view skip the read, apply the platform values and report state `not-read-test-mode` (as `runAndRecord` already runs without a store in test mode); when a test wires a reader with `setReadTenantRulesFile` it is used. Outside test mode an unwired reader is a visible fault: the move on is refused with class `reader-not-wired`.
- **The cache.** `src/web-ui/modules/tenant-rules-cache.js`. It holds, per key, the normalised text, its hash, the state (`file`, `no-file` or `malformed`), the schema version and the read time; effective settings are recomputed from the text on every use. The key is `JSON.stringify([tenantId, productId, owner, repo, path])` so no concatenation can collide, and two tenants on one repository have separate entries. The token is in neither key nor value. Entries live 5 minutes on an injectable clock (`setClock(fn)`). Only a completed read is cached, including one that finds a malformed file (a stable fact about the text, kept until expiry or refresh); an `unreadable` result is never cached and never replaces a cached entry, from a normal read or a refresh. Concurrent misses for one key share one read (single flight). **Lag, stated honestly:** a confirmation can use a copy up to 5 minutes old in either direction. A file added or a number raised can take up to 5 minutes to apply (a cached `no-file` is the likeliest case), and a file removed or loosened up to 5 minutes to stop applying. With several server machines the cache is per process, a refresh reaches one machine, and two machines can serve different versions for up to 5 minutes; the recorded hash (gac-s10b2) says which was used. Accepted, recorded in decisions.md.
- **Refresh.** A state-changing POST route `/gates/rules/refresh` guarded by `_csrf.csrfGuard` as `handlePostGateConfirm` is. Any signed-in person of the tenant may refresh a product of their own tenant (a product of another tenant answers 404, never revealing it exists). It re-reads at once, limited to one refresh per product per 30 seconds on the injectable clock. A failed refresh leaves the cached entry in place. The button and its notices are drawn in gac-s10b2.
- **The refusal on the confirm path.** For `unreadable` the handler answers HTTP 502 `{ error: 'rule-file-unreadable', message, detail: <class> }`; for `malformed` HTTP 502 `{ error: 'rule-file-malformed', message, detail: <reason> }`. Both come before `runAndRecord`, so no check results are recorded, and the event `rule_file_unreadable` or `rule_file_malformed` is logged without the token, a raw path or file text. The message is honest about the state: it says the stage is already recorded as complete and its artefact committed, and that this refusal stops the move on to the next stage. It also tells the person the file path (`governance/tenant-rules.json`), the reason or the class, `fix the file, then press refresh on the gates view for this product` with a link to that view, and that another server can take up to 5 minutes to see the fix. A journey with no `productId` or a product without a repository is never refused for this (state `no-repository`). The board's Advance relay (`src/web-ui/routes/products.js`) shows the same message as it shows other refusals.
- **A future web editor** (gac-s11) must read the raw text, so a malformed file cannot block its own repair; recorded in decisions.md.
- **Touchpoints named.** `src/web-ui/routes/journey.js` (new read, new refresh route wiring); `governance/check-list.json`, which cites `journey.js` in 14 entries (including line 2807) and fails `src/enforcement/check-list.js` when a cited line moves or stops quoting the text, so quotes and line numbers are updated and the notes about web enforcement (about line 176 and siblings) are corrected; the tests that run `node scripts/check-gate-list.js` (`tests/check-gac-s4-web-check-results.js` about line 935 and `tests/check-gac-s1-check-list.js`). Any test of `journey.js` runs `node scripts/check-journey-fixture-usage.js` (Category F).
- **Release order.** This story alone makes every confirmation for every product with a connected repository depend on a GitHub read and refuse on a malformed file, while changing no verdict until gac-s10c1 ships. That is deliberate: it ships together with gac-s10c1, or gac-s10c1 follows promptly.
- Tenant isolation (product constraint 4), MC-SEC-01 (mandatory security constraint on unsanitised text: everything shown is escaped), product constraint 2 (floors cannot be weakened: the text is only interpreted by the gac-s10a function), the token is `req.session.accessToken`. The command line and the continuous integration (CI) gate have no session token and do not use this reader (gac-s10c1, gac-s10c3).

## Dependencies

- **Upstream:** gac-s10a; gac-s2, gac-s3 and gac-s4 (done)
- **Downstream:** gac-s10b2, gac-s10c1, gac-s10c3, gac-s18 (reuses the reader), gac-s19 (needs the cached text, hash and schema version)

## Acceptance Criteria

**AC1:** Given a product with a connected repository holding `governance/tenant-rules.json`, When a stage is confirmed, Then the adapter is called once with the product's owner, repository, the person's token and a deadline, and the result is state `file` with the settings from `interpretTenantRules`.

**AC2:** Given two tenants whose journeys have the same feature slug and different products, When each confirms a stage, Then each resolves its own product's repository through `getProductRepoForTenant` with its own `tenantId` and `productId`, and neither ever receives the other's owner or repository.

**AC3:** Given a journey with a `productId` that is not a product of the journey's tenant, When a stage is confirmed, Then the move on is refused with class `product-not-found` and the platform values are not applied.

**AC4:** Given a journey with no `productId`, or a product row with no owner or repository name, When a stage is confirmed, Then the state is `no-repository`, the platform values apply and no network call is made.

**AC5:** Given a product whose `repo_provider` is not GitHub, When a stage is confirmed, Then the move on is refused with class `provider-unsupported`.

**AC6:** Given a readable repository (the root listing succeeds) with no `governance/tenant-rules.json`, When a stage is confirmed, Then the state is `no-file` and the platform values apply.

**AC7:** Given a repository the token cannot see (the file fetch and the root listing both answer not found), When a stage is confirmed, Then the move on is refused with class `repository-not-visible`.

**AC8:** Given the file fetch fails with an `ArtefactFetchError` (401, 403, 5xx, rate limit or network), When a stage is confirmed, Then the move on is refused with class `fetch-failed`.

**AC9:** Given the file path holds a folder, or the adapter throws a `TypeError` (a symbolic link or submodule), When a stage is confirmed, Then the move on is refused with class `not-a-file`.

**AC10:** Given a slow local fake GitHub server in which each request takes 900 milliseconds, When an uncached read runs, Then the second request is given only the remaining budget (not 1500), the whole read ends within 1500 milliseconds plus a stated tolerance, and the class is `timeout`.

**AC11:** Given an `ArtefactFetchError` whose `cause` is `timeout`, When the read is classified, Then the class is `timeout`, not `fetch-failed`.

**AC12:** Given the reader is unwired and `NODE_ENV` is not `test`, When a stage is confirmed, Then the move on is refused with class `reader-not-wired`, and platform values are not applied.

**AC13:** Given `NODE_ENV=test` and no reader wired, When a stage is confirmed, Then the read is skipped, the platform values apply and the state is `not-read-test-mode`; and Given a test wires a reader, Then it is used.

**AC14:** Given a read under 5 minutes old on the injected clock, When the same product is read again, Then the adapter is not called.

**AC15:** Given the injected clock has moved past 5 minutes, When the product is read, Then the adapter is called again.

**AC16:** Given an `unreadable` result, When the product is read again, Then the adapter is called again, because failures are never cached.

**AC17:** Given a malformed result was read, When the product is read again within 5 minutes, Then the cached malformed result is served without a new read.

**AC18:** Given ten concurrent reads for one key on a cold cache, When they run, Then the adapter is called once.

**AC19:** Given two tenants on the same repository, and tenant and repository names that would concatenate to the same string, When each is read, Then each has its own cache entry and key.

**AC20:** Given a cached read, When a signed-in person of the tenant POSTs refresh with a valid CSRF token, Then the repository is read again at once and the entry is replaced.

**AC21:** Given a refresh less than 30 seconds after the last one for the product, When it is posted, Then nothing is read and the response says it was refreshed less than 30 seconds ago.

**AC22:** Given a cached good entry, When a refresh fails, Then the cached entry is still served and unchanged.

**AC23:** Given a refresh POST with no valid CSRF token, When it is received, Then it is rejected and nothing is read.

**AC24:** Given a refresh POST for a product of another tenant, When it is received, Then the answer is 404 and nothing is read.

**AC25:** Given a state `unreadable`, When a stage is confirmed, Then the response is HTTP 502 `rule-file-unreadable` with the class, no check results are recorded, and the event `rule_file_unreadable` is logged without the token or a raw path.

**AC26:** Given a state `malformed`, When a stage is confirmed, Then the response is HTTP 502 `rule-file-malformed` with the reason from gac-s10a, no check results are recorded, and the event `rule_file_malformed` is logged without the token, a raw path or file text.

**AC27:** Given either refusal, When the message is read, Then it states that the stage is already recorded as complete and its artefact committed and that the move on is refused, gives the path `governance/tenant-rules.json`, the reason or class, the instruction to fix the file and press refresh on the gates view for the product with a link to it, and that another server can take up to 5 minutes.

**AC28:** Given a malformed file that holds a duplicate key named `secret-key-name`, When the refusal message and the view reason are produced, Then neither contains `secret-key-name` or any value from the file.

**AC29:** Given a session whose `_stageDone` is already true (the production sequence, with the stage completed and committed by `skills.js`), When the gate confirm runs with an unreadable or malformed file, Then the move on is refused; and Given `_stageDone` is not set, Then it is refused the same way.

**AC30:** Given the board's Advance relay, When the refusal occurs, Then the board shows the same message.

**AC31:** Given `wireTenantRulesReader()` and a local fake GitHub server serving different files for two owner and repository pairs, When two tenants each confirm a stage, Then each gets its own, different effective settings through the real adapter.

**AC32:** Given `server.js`, When it starts outside test mode, Then it calls `wireTenantRulesReader()` and the unwired stub is no longer in place; and Given the stub is called unwired, Then it throws the stated message.

**AC33:** Given the edits to `journey.js`, When `node scripts/check-gate-list.js` and the two tests that run it execute, Then they pass with the updated quotes and line numbers in `governance/check-list.json`.

## Out of Scope

- Recording the state and hash with results, the migration, and the notices on the gates view (gac-s10b2).
- Applying the settings to a verdict or a mode (gac-s10c1, gac-s10c2, gac-s10c3).
- The file's own text in the view (gac-s19) and a read for a person the organisation has granted access (gac-s19 and the access-grant question).
- Editing the file from the web (gac-s11, gac-s12); a second repository connection; a stored product-level credential; a last known good copy.
- Moving the read into `skills.js`.

## NFRs

- **Performance:** A cached read adds under 50 milliseconds; an uncached read has one 1500 millisecond deadline across both requests.
- **Security:** Tenant isolation tested including colliding slugs and cache keys; refresh is CSRF guarded; no token, raw path or file text in logs, messages or cache keys.
- **Accessibility:** Not applicable here (the screens are in gac-s10b2); the refusal message is plain text a screen reader reads in order.
- **Audit:** Each refusal is logged with its class or reason.

## Complexity Rating

**Rating:** 3
**Reason:** A new injectable adapter with a two-step read under one deadline, a cache with isolation, a tenant-scoped resolver, a state-changing route and a fail closed refusal on a path that runs at every confirmation.
**Scope stability:** Unstable (it depends on the existing connection being able to list the repository root)

## Review findings answered

Run 1 (`review/gac-s10b-review-1.md`): 1-H1 (whose token): the owner decision and AC7 to AC9, AC16, AC22. 1-H2 (no state for unreadable): the classes and AC7 to AC12, AC25. 1-M1 (cache): the cache bullet and AC14 to AC19, AC22. 1-M2 (wiring testable): AC13, AC31, AC32 and the ordering constraint. 1-M3 (unit of lookup): the isolation bullet and AC2 to AC4. 1-M4 (audit window): gac-s10b2. 1-M5 (migration): gac-s10b2. 1-M6 (timeout): AC10, AC11. 1-M7 (design track): gac-s10b2 carries the screens and the flag. 1-M8 (mock shapes): "The reader interface" and AC9, AC11 (real classes, `TypeError`, empty text). 1-L1 to 1-L6: upstream and downstream corrected; the stop condition is a precondition; collisions AC19.
Run 2 (`review/gac-s10b-review-2.md`): 2-H1 (read sits in a block production skips): the owner decision 3, the placement, honest wording and AC27, AC29. 2-M1 (resolver not tenant scoped): the isolation bullet, AC2, AC3. 2-M2 (tightening never lags is false): the lag statement. 2-M3 (recovery): AC27. 2-M4 (budget): AC10, AC11. 2-M5 (two adapters, test mode ordering): the reader interface, wiring and AC13, AC31, AC32. 2-M6 (compound ACs): split into 33. 2-M7 (CSRF, cross-tenant): AC23, AC24. 2-M8 (check-list touchpoint): the touchpoints bullet and AC33. 2-L1 (non-GitHub): AC5. 2-L2 (release order): the release order bullet. 2-L3 (viewer token): gac-s10b2 view text. 2-L4 (test-mode recorded state): gac-s10b2. 2-L5 (reason echoes file text): AC28. 2-L6 (single flight): AC18.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
