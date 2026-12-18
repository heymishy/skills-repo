**Superseded 2026-12-18 by gac-s10b1a, gac-s10b1b, gac-s10b1c1, gac-s10b1c2, gac-s10b2a and gac-s10b2b (split after review runs 2 and 3; owner-approved).**

## Story: Read an organisation's rule file through the product repository connection and record which rules were applied

**Story ID:** gac-s10b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **keep my organisation's rule file in my own repository and have the platform read it from there, and refuse to confirm a stage when it cannot tell what my rules are**,
So that **our rules are ours, nobody can step below them by lacking access or by an outage, and every recorded check result shows which version of them was in force**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It brings the organisation's file into the platform without a second connection, never lets an unreadable repository fall back to the platform's weaker values, and ties each recorded result to the exact file, the state of the read and the settings read.

## Architecture Constraints

- **Owner decision (decisions.md, 2026-12-18, option 2 of the reader options in `review/gac-s10b-review-1.md`):** the signed-in person's own token reads the file; when the product's repository is configured but the file cannot be read the stage is refused (fail closed), not judged by the platform values. Four distinct states are told apart everywhere: no connected repository; repository readable but no file; could not read; malformed file. A second owner decision (2026-12-18) changed format rule 4: a malformed file is refused exactly like an unreadable repository, with a message saying it is malformed and why; nothing falls back silently to the platform values. Only an absent file (repository readable, no file) and no connected repository mean the platform values apply. A last known good copy and a stored product-level credential are not part of this story.
- ADR-013 (architecture decision record 13): the text is interpreted only by `interpretTenantRules` from gac-s10a; this story fetches, caches, classifies the read and records.
- ADR-012: vendor-specific access (GitHub) sits behind an adapter. This story reuses the existing product repository connection: the product's `repo_provider`, `repo_owner` and `repo_name` columns (`src/web-ui/modules/product-repo.js`) and the repository path adapter in `src/web-ui/adapters/artefact-fetcher.js`. It builds no second connection. Precondition (checked in the first implementation task, not a runtime behaviour): the wired adapter can list the repository root with an empty path; if it cannot, a one-line change to pass the empty path through is added to the contract.
- **The unit of lookup is the product.** A tenant can have several products, each with its own repository and file. On the confirm path the repository is resolved exactly as the artefact commit already does it: `ownerRepoForFeature(journey.featureSlug, req.session.accessToken)` in `src/web-ui/adapters/export-data-source.js`, for a journey whose `journey.productId` is set. The gates view has no journey: it shows one product at a time, chosen by a `product` query parameter that must be one of the signed-in person's own tenant's products (otherwise 404), defaulting to the tenant's first product by name that has a connected repository, with a selector listing the others.
- **Relationship to acdg-s1 (the existing refusal).** In `routes/journey.js`, a journey with `productId` whose repository cannot be resolved is already refused with HTTP 502 `artefact-commit-failed` before the stage is marked complete. That refusal is unchanged and runs first. "No connected repository" in this story therefore means only: a journey with no `productId`, or a product row with no `repo_owner` or `repo_name` set. Both are stages the platform can judge only by its own values and are told so.
- **Where the read sits on the confirm path.** Immediately after the repository is resolved and before the artefact is committed and before the stage is marked complete. If the read ends in state `unreadable` the handler answers HTTP 502 with `{ error: 'rule-file-unreadable', message, detail: <class> }`, the artefact is not committed, the stage is NOT marked complete, no check results are recorded, and `_logCrossChannelEvent('rule_file_unreadable', ...)` records the product, stage and class (never the token or a raw path). This is the same shape and the same position as the acdg-s1 refusal. The board's Advance relay (`src/web-ui/routes/products.js`) shows the 502 message the way it shows the existing commit failure.
- **The read, step by step (`resolveRulesForProduct`).** (1) No repository configured: state `no-repository`, no network call. (2) Fetch `governance/tenant-rules.json` with the person's token. Success with text: state `file` or `malformed` as `interpretTenantRules` decides. State `malformed` is a refusal: the handler answers HTTP 502 `{ error: 'rule-file-malformed', message, detail: <reason from interpretTenantRules> }` at the same position and with the same effects as `rule-file-unreadable` (artefact not committed, stage NOT marked complete, no results recorded, event `rule_file_malformed` logged without the token, a raw path or the file text), and the message says the organisation's rule file is malformed and why and that the stage will be refused until it is fixed. (3) On `ArtefactNotFoundError` only: list the repository root. If the listing succeeds the repository is readable and there is simply no file: state `no-file`. If the listing also answers not found, the repository is invisible to this token (GitHub answers 404 for a private repository the token cannot see): state `unreadable`, class `repository-not-visible`. (4) Any other error is `unreadable`: class `fetch-failed` for `ArtefactFetchError` (401, 403, 5xx, rate limit, network), `timeout` when the budget below expires, `not-a-file` when the path holds a folder (array result) or a symbolic link or submodule (the real adapter throws a `TypeError` from `data.content.replace`), and `reader-not-wired` when the unwired stub throws. Empty text is passed to gac-s10a, which treats it as malformed (so it refuses); a file over 1 MB comes back from GitHub as empty text and is malformed for the same reason (it is over 10 KB in any case).
- **Time budget.** The platform's rule checks may add at most 2 seconds to a stage confirmation (nfr-profile, gac-s4), and that 2 seconds includes this read. An uncached read, the file fetch and any root listing together, has a total budget of 1500 milliseconds, passed as the `timeoutMs` argument that the real adapter function `realFetchRepoPath(owner, repo, path, token, timeoutMs)` already accepts (the four-argument wrapper `fetchRepoPath` cannot pass it, so the reader calls the wired function through `getFetchRepoPath()` with five arguments). Expiry is state `unreadable`, class `timeout`, and the stage is refused. A cached read adds under 50 milliseconds. The artefact commit is outside this budget.
- **The cache.** In `src/web-ui/modules/tenant-rules-cache.js`. It holds, per key, the normalised text, its hash (from gac-s10a), the state (`file`, `no-file` or `malformed`), the schema version and the read time. The effective settings are not cached: they are recomputed from the text by the pure function on every use so a cache never holds a stale interpretation. The key is `JSON.stringify([tenantId, productId, owner, repo, path])` so no two tenants or repositories can build the same key by concatenation, and two tenants pointing at the same repository still get separate entries. The token is never part of the key or the value. Entries live 5 minutes measured with an injectable clock (`setClock(fn)`, default the system clock). A malformed result is cached: it is a stable fact about the text, so it is kept until the 5 minutes pass or someone presses refresh, after which the next read sees a corrected file (a person who has just fixed the file presses refresh). Only a successful read, including a read that finds a malformed file, is cached: a failure (state `unreadable`) is never stored and never replaces a cached good value, whether it came from a normal read or from the refresh button. When the file is removed or loosened in the repository, a confirm can still use the older, stricter copy for at most 5 minutes (tightening is never lagging, loosening lags up to 5 minutes; accepted). The cache is per server process: with several machines a refresh reaches one machine and two machines can serve different versions for up to 5 minutes, and the recorded hash says which was used (accepted and recorded in decisions.md).
- **Refresh.** Any signed-in person of the tenant may press the refresh button on the gates view for a product of their own tenant. It re-reads at once, subject to a limit of one refresh per product per 30 seconds (injectable clock); a refresh inside the limit shows "refreshed less than 30 seconds ago" and reads nothing. A failed refresh leaves the cached good value in place and shows a "could not refresh" notice naming the class.
- **Every confirm reads through the cache.** A cache hit is used by the confirm path as it is by the view; a miss reads with the confirming person's token (who has just proved write access by being about to commit).
- Injectable adapter rule (CLAUDE.md D37), four mandatory parts: (1) the reader `readTenantRulesFile(owner, repo, path, token, timeoutMs)` in `src/web-ui/adapters/tenant-rules-reader.js` is an injectable adapter whose unwired default throws `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.`; (2) an explicit acceptance criterion (AC13) requires the real implementation to be wired by the named function `wireTenantRulesReader()` that `server.js` calls, and verified; (3) the implementation plan names the wiring as its own task, separate from the reader and cache task; (4) the wiring test asserts behaviour: through the real adapter against a local fake GitHub server (the real adapter reads `GITHUB_API_BASE_URL`), two products in two tenants each read their own, different file and get different effective settings, not merely that a function reference was assigned.
- **Test mode.** In `NODE_ENV=test`, when no reader is wired, the confirm skips the read, applies the platform values and records state `not-read-test-mode`, exactly as `runAndRecord` already runs without a store in test mode. Outside test mode an unwired reader is a visible fault: the stage is refused with class `reader-not-wired`, never silently defaulted. A test asserts both.
- **Mock shapes.** Test doubles must be the real shapes: file text as a string; a folder as an array of `{ name, path, type }`; `new ArtefactNotFoundError(featureSlug, artefactType)` for 404 (the mock uses the real class, which takes two arguments and builds its own message); `new ArtefactFetchError(message, cause)` for other failures; a `TypeError` for a symbolic link or submodule; and empty text for a file over 1 MB. The test plan must read the real wiring in `server.js` (where `setFetchRepoPath(realFetchRepoPath)` is wired only when `NODE_ENV !== 'test'`) before writing the doubles.
- **Recording.** The results table `gate_check_results` (gac-s4, append-only) gets new nullable columns through the same idempotent migration function that creates it, `migrateGateCheckResultsSchema` in `src/web-ui/modules/gate-check-results.js`, run after the `CREATE TABLE` (so a fresh database works) with `ADD COLUMN IF NOT EXISTS`: `rule_file_hash` (SHA-256 per gac-s10a, or `none`), `rule_file_state` (`file`, `no-file`, `no-repository` or `not-read-test-mode`; `malformed` and `unreadable` are never recorded in results because those stages are refused) and `applied_settings` (JSON text: the effective settings, the rejections, the not recognised list, the schema version, the notice kind, and `appliedToVerdict`). `appliedToVerdict` is `false` until gac-s10c wires the validators and sets it `true`, so a row never claims settings were applied that the validators did not use. `none` is recorded only for a confirmed absence (`no-file`, `no-repository`); an unreadable or malformed read records nothing because the stage is refused. Touchpoints in `gate-check-results.js`: `COLUMNS`, `buildRows`, `pgStore.insert` and `select`; and the in-memory fake database `src/web-ui/adapters/fake-test-db.js` must understand the three columns. Rows written before the change keep null in all three; the view says "recorded before rule files existed" for them, never `none`. Nothing is updated or deleted (product constraint 5, files versioned and hashed, results append-only).
- Tenant isolation (product constraint 4): the file is looked up only for a product of the signed-in person's own tenant, resolved server side; owner and repository come from the stored row and are checked against the provider's name pattern before use; the path is a fixed constant never built from request data. One organisation's file is never read for, or shown to, another.
- Input validation and escaping: text over 10240 bytes is not parsed (gac-s10a); everything shown on a screen is escaped (MC-SEC-01, the mandatory security constraint on unsanitised text); no token or raw path is written to logs.
- Product constraint 2 (floors cannot be weakened) holds because the text is only ever interpreted by the gac-s10a function.
- The access token is the signed-in person's `req.session.accessToken` (never `req.session.token`). The command line and the continuous integration (CI) assurance gate have no session token and do not use this reader: the command line reads the working copy and CI reads the base branch file (gac-s10c).
- Design system: the notices, the refresh button, the product selector and the link to the connection page follow `DESIGN.md` including its 768px rule, are server rendered through `renderShellWithNav` and set `hasDesignSystemTrack: true`. Every acceptance criterion below is asserted on rendered text or markup (a `role="alert"` block with its words, a button element), not on CSS layout, so none needs classification under the layout rule at DoR.

## Dependencies

- **Upstream:** gac-s10a (the pure function and the floors); gac-s2 and gac-s3 (done: the gates view the notices appear in); gac-s4 (done: the results store and the confirm path)
- **Downstream:** gac-s10c, gac-s18 (reuses the reader), gac-s19 (needs the cached text, hash and schema version this story keeps)

## Acceptance Criteria

**AC1:** Given a product with a connected repository that holds `governance/tenant-rules.json`, When the gates view for that product is opened, Then the file is read through the existing connection with the person's token and `interpretTenantRules` returns its effective settings, state `file`.

**AC2:** Given a file was read less than 5 minutes ago (clock injected), When the view is opened again, Then the repository adapter is not called a second time; and Given the injected clock has moved past 5 minutes, When it is opened, Then the adapter is called again.

**AC3:** Given a cached good read, When any signed-in person of the tenant presses refresh, Then the repository is read again at once; and Given a second press within 30 seconds, Then nothing is read and the view says it was refreshed less than 30 seconds ago.

**AC4:** Given a cached good read, When a refresh fails (the adapter throws), Then the cached value is still served, nothing replaces it, and the view says it could not refresh and names the class; and Given a failed first read, Then nothing is cached and the next open reads again.

**AC5:** Given a journey with no `productId`, or a product with no repository owner or name set, When the view is opened or a stage is confirmed, Then state is `no-repository`, the platform values apply, no network call is made, and the view says no repository is connected with a link to the existing product repository connection page.

**AC6:** Given a journey with a `productId` whose repository cannot be resolved, When a stage is confirmed, Then the existing acdg-s1 502 `artefact-commit-failed` refusal is returned unchanged and this story's read does not run.

**AC7:** Given a product whose repository is readable (the root listing succeeds) and has no `governance/tenant-rules.json`, When the view is opened or a stage is confirmed, Then state is `no-file`, the platform values apply, and the view says no rule file was found in a repository that could be read; and the hash recorded is `none`.

**AC8:** Given a product whose repository the token cannot see (the file fetch and the root listing both answer not found), When the view is opened, Then it says the repository could not be read with the viewer's sign-in (class `repository-not-visible`), never "no rule file was found" and never "platform defaults apply".

**AC9:** Given a repository where the read fails by an `ArtefactFetchError` (401, 403, 5xx, rate limit), or takes longer than the 1500 millisecond budget, or the path holds a folder, a symbolic link or a submodule (`TypeError`), or the reader is unwired outside test mode, When a stage is confirmed, Then the response is HTTP 502 `rule-file-unreadable` with the class named, the artefact is not committed, the stage is NOT marked complete, no check results are recorded, and the event `rule_file_unreadable` is logged without the token or a raw path (one case per class in the test plan).

**AC10:** Given a file that is malformed (not valid JSON, not an object, over 10240 bytes, empty text including a file over 1 MB, wrong or missing `schemaVersion`, a duplicate or prototype pollution key), When a stage is confirmed, Then the response is HTTP 502 `rule-file-malformed` whose message says the file is malformed and gives the reason from `interpretTenantRules`, the artefact is not committed, the stage is NOT marked complete, no check results are recorded, and the event `rule_file_malformed` is logged without the token, a raw path or the file text; and Given the same file, When the view is opened, Then it says the file is malformed with the reason, never that platform values apply.

**AC10b:** Given a malformed result was cached, When the cache entry is under 5 minutes old, Then it is served without a new read; and When refresh is pressed after the file is corrected, Then the next confirm is no longer refused; and a failed read never overwrites a cached malformed result, which only a successful read of new text replaces.

**AC11:** Given two organisations whose repositories hold different rule files, and a second pair of tenants whose products point at the same repository, When each opens the view, Then each sees only its own settings, neither the cache nor any notice contains the other's content, tenant and repository names that would concatenate to the same string get different cache keys, and the two tenants on the same repository have separate cache entries.

**AC12:** Given a stage is confirmed for a product with a repository, When its check results are saved, Then every row carries `rule_file_hash`, `rule_file_state` and an `applied_settings` JSON holding the settings, rejections, not recognised keys, schema version, notice kind and `appliedToVerdict: false`.

**AC13:** Given the database before and after the migration, When the migration runs twice, and once on a fresh database (so the `CREATE TABLE` comes first), Then there is no error and the three columns exist exactly once; and Given rows written before the migration, Then they are unchanged, hold null in the three columns, and the view labels them "recorded before rule files existed".

**AC14:** Given `server.js` calls `wireTenantRulesReader()` and a local fake GitHub server answers different files for two owner and repository pairs, When two different tenants each confirm a stage or open the view, Then each reads its own file through the real adapter and gets its own, different effective settings; and Given the reader is unwired and `NODE_ENV` is not `test`, Then a confirm is refused with class `reader-not-wired` and does not return defaults; and Given `NODE_ENV=test` and no reader, Then state `not-read-test-mode` is recorded.

**AC15:** Given the notices, the refresh button, the selector and the connection link, When the view is rendered, Then each notice is a `role="alert"` block whose words name its state (so no state relies on colour), the refresh control is a button element reachable by keyboard, every file-derived or error-derived string is escaped, a `product` parameter that is not one of the tenant's own products answers 404, and the page contains no token.

## Out of Scope

- Applying the settings to a verdict or a mode, and the side by side display (gac-s10c).
- Showing the file's own text in the view (gac-s19) and a read for a person the organisation has granted access (gac-s19 owns that question; on a cold cache such a person's token cannot read the repository).
- Editing the file from the web interface (gac-s11, gac-s12).
- Reading an organisation-wide default file.
- A second repository connection, a stored product-level credential and a last known good copy (decided against for now, decisions.md 2026-12-18).
- The command line and CI reading of the file (gac-s10c).

## NFRs

- **Performance:** A cached read adds under 50 milliseconds; an uncached read has a total budget of 1500 milliseconds, inside the 2 second limit the platform's rule checks may add to a stage confirmation (the artefact commit is outside it); on expiry the stage is refused.
- **Security:** Tenant isolation tested including key collisions; text escaped; no token or raw path written to logs or cache.
- **Accessibility:** Notices are readable by a screen reader and do not rely on colour alone.
- **Audit:** Each result is stored with the hash, the state and the settings read; `none` never stands for an outage.

## Complexity Rating

**Rating:** 3
**Reason:** A new injectable adapter, a cache, a fail closed refusal on the confirm path, a migration of an append-only table, and a tenant isolation test that must prove behaviour, all on a path that runs at every stage confirmation.
**Scope stability:** Unstable (it depends on the existing connection being able to list the repository root)

## Review findings answered (review run 1, 2026-12-18)

- 1-H1 (whose token reads the file): resolved by the owner decision and Architecture Constraints "The read, step by step", AC5 to AC10 (distinct states, fail closed, no silent fallback). The finding's cases (a) to (f): a person without access is refused (AC8, AC9); a 404 from an invisible repository is told apart by the root listing (AC8); failures are never cached and a failed refresh cannot replace a good value (AC4); the view says "could not read" not "platform defaults" (AC8); the granted person in gac-s19 and the cold cache remain out of scope for gac-s19 to settle; the nfr-profile line about showing the last read with its age is not met because last known good is not part of this decision (nfr-profile to be reconciled when that option is revisited).
- 1-H2 (no AC or recorded status for unreadable): AC9 and AC12; `none` only for a confirmed absence.
- 1-M1 (cache): "The cache", "Refresh", AC2 to AC4 (what, failures, who refreshes, throttle, injected clock, two assertions split); the per-process limit is accepted and written down.
- 1-M2 (AC8 untestable, test mode): AC14 with the named function `wireTenantRulesReader()`, a fake GitHub server, and the test mode rule.
- 1-M3 (unit of lookup): "The unit of lookup is the product", AC5, AC6.
- 1-M4 (audit window and mapping): `appliedToVerdict`, the recorded rejections, not recognised keys and state, in "Recording" and AC12.
- 1-M5 (migration touchpoints, old rows): "Recording" and AC13, split into separate assertions.
- 1-M6 (timeout against the 2 second NFR): the 1500 millisecond budget.
- 1-M7 (design track): `hasDesignSystemTrack: true` and AC15.
- 1-M8 (mock shapes): "Mock shapes".
- Rule 4 question (a typo silently dropping every stricter rule): resolved by the owner's decision of 2026-12-18; a malformed file is now refused (AC10, AC10b).
- 1-L1 to 1-L6: upstream and downstream lists corrected; abbreviations expanded (ADR-012 is "architecture decision record 12: vendor access behind an adapter"); the build-time stop condition is a precondition not a runtime behaviour; cache key collision is AC11; the stale gac-s3 references are corrected in gac-s3; the view is named as the gates view in AC1.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
