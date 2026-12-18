## Test Plan: Resolve a product's repository for its own tenant and read its rule file through the repository connection

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18
**Review status:** PASS, run 5 (`review/gac-s10b1a-review-5.md`; 0 HIGH; 5-M1 to 5-M3 answered in the story)

Tests are specifications written before the code; each is expected to fail until the story is built (`src/web-ui/modules/tenant-rules.js`, `src/web-ui/adapters/tenant-rules-reader.js` and `getProductRepoForTenant` do not exist yet). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file; one file runs alone with `node tests/check-gac-s10b1a-resolve-tenant-rules.js`. Plain Node with built-in `assert`, `http`, `child_process`; a tick or cross per assertion; non-zero exit on failure. No Playwright spec: the story has no screen.

**Proposed test file (one for the story):** `tests/check-gac-s10b1a-resolve-tenant-rules.js`.

**Proposed modules under test** (names from the story): `src/web-ui/modules/tenant-rules.js` exporting `resolveTenantRules`; `src/web-ui/adapters/tenant-rules-reader.js` exporting `readTenantRulesFile`, `setReadTenantRulesFile`, `checkRepositoryReadable`, `setCheckRepositoryReadable`; `src/web-ui/modules/product-repo.js` gaining `getProductRepoForTenant(pool, tenantId, productId)`; `src/web-ui/adapters/artefact-fetcher.js` where `realFetchRepoPath` gains the entry `size`; `src/web-ui/adapters/fake-test-db.js` understanding the new query. The real two-step implementations need exported names, which the story does not give; this plan assumes `realReadTenantRulesFile` and `realCheckRepositoryReadable` exported from `tenant-rules-reader.js` (see "Criteria that need a story edit", item 1).

### Test harness (described once; used by most tests)

- **Fake GitHub server.** An `http` server started on port 0 at the top of the test file, before any repository module is required, because `artefact-fetcher.js` reads `process.env.GITHUB_API_BASE_URL` once when it is loaded. The test starts the server, sets `process.env.GITHUB_API_BASE_URL = 'http://127.0.0.1:<port>'`, and only then requires the modules. It serves `/repos/<owner>/<repo>/contents/<path>` from a route table: a file as `{ type: 'file', encoding: 'base64', content: <base64 with a newline every 60 characters>, size }`, a folder as an array of `{ name, path, type, size }`, 404 as `{ message: 'Not Found' }`, other statuses, a body that is not JSON, a symbolic link as `{ type: 'symlink', target }` with no `content`, and a delay per route. It records every request (path, `Authorization` header, arrival time, whether the client closed the connection early). The real GitHub answers a path that is a folder with an array and a symbolic link or submodule without `content`, and a file over 1 MB with `content: ''` and `encoding: 'none'`; the doubles use exactly these shapes (the story's "Mock shapes" rule).
- **Real adapter.** `setFetchRepoPath(realFetchRepoPath)` is called by the test, as `server.js` does outside test mode (line 286); the reader is then wired with the real two-step implementations through `setReadTenantRulesFile` and `setCheckRepositoryReadable`.
- **Fake reader.** For resolver tests that do not need the network, `setReadTenantRulesFile(fn)` and `setCheckRepositoryReadable(fn)` receive recording doubles returning exactly the four documented outcomes: `{ outcome: 'text', text }`, `{ outcome: 'no-file' }`, `{ outcome: 'too-large' }`, `{ outcome: 'unreadable', class }`, and `{ outcome: 'readable' }`.
- **Fake database.** `createFakeTestDb()` from `fake-test-db.js` seeded through its own `INSERT INTO products` and `UPDATE products SET repo_provider ...` branches (the same ones `/test/seed-product-repo` uses), or a small hand-rolled pool `{ query(sql, params) }` that records each call and answers the new products query with rows shaped `{ repo_provider, repo_owner, repo_name }`.
- **Environment.** Each test sets `process.env.NODE_ENV` and `process.env.DATABASE_URL` explicitly and restores them in `finally`, and loads `tenant-rules.js` and `tenant-rules-reader.js` fresh with `delete require.cache[...]` where it needs the unwired state (as `tests/check-itar-s3-web-ui-rendering.js` does with `freshRequire`). The platform floors and modes come from the real `loadPlatformFloors()` (gac-s10a2) reading the shipped files unless a test sets `setPlatformDir`.
- Valid rule text used where a file is read: `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | A connected repository with a file: adapter called once with owner, repo, token, deadline; state `file` | 2 | 1 | — | — | — | 🟢 |
| AC2 | Two tenants, two products: each resolves only its own owner and repo | 4 | 2 | — | — | — | 🟢 |
| AC3 | A product the tenant does not have: `unreadable`, `product-not-found`, no platform values | 1 | — | — | — | — | 🟢 |
| AC4 | No owner or name, and local mode: `no-repository`, platform values, no network call, no throw | 2 | — | — | — | — | 🟢 |
| AC5 | Null `repo_provider` is treated as GitHub | 1 | — | — | — | — | 🟢 |
| AC6 | A provider other than `github`: `provider-unsupported`, no network call | 2 | — | — | — | — | 🟢 |
| AC7 | Readable repository, no file: `no-file`, platform values | — | 1 | — | — | — | 🟢 |
| AC8 | Repository invisible to the token: `repository-not-visible` | — | 1 | — | — | — | 🟢 |
| AC9 | Fetch failures: 401, 403, 5xx, rate limit, non-JSON 200, timeout cause | — | 6 | — | — | — | 🟢 |
| AC10 | A folder, or a `TypeError`: `not-a-file` | — | 2 | — | — | — | 🟢 |
| AC11 | One 1500 millisecond budget across two requests; ends within 2000; class `timeout` | 2 | 1 | — | — | — | 🟡 |
| AC12 | A file over 1 MB: `malformed` with the over-1-MB reason (and the boundary, and the listing change) | — | 4 | — | — | — | 🟢 |
| AC13 | Unwired readers outside test mode: `reader-not-wired`; stubs throw their messages | 3 | — | — | — | — | 🟢 |
| AC14 | Test mode with no reader: no query, `not-read-test-mode`; a wired reader is used | 4 | — | — | — | — | 🟢 |
| AC15 | Seven states, exact field set and value rules | 7 | — | — | — | — | 🟢 |
| AC16 | No `productId`: `no-product`, no query, no network call | 1 | — | — | — | — | 🟢 |
| AC17 | Query throws, and pool unwired with `DATABASE_URL` set: `lookup-failed`, nothing thrown | 2 | — | — | — | — | 🟢 |
| AC18 | Tenant from journey or session; both present and different: `tenant-mismatch` | 3 | — | — | — | — | 🟡 |
| AC19 | Corrupt floors and modes files: both notices reach the result | 2 | — | — | — | — | 🟢 |
| NFR | One deadline (performance), tenant-scoped lookup and no token or file text in logs (security) | 3 | — | — | — | — | 🟢 |

Totals: 56 tests: 35 unit (with doubles; T1 to T6, T8 to T12, T24, T25, T29 to T50 as listed, the numbers T7, T13 to T23 and T26 to T28 are not used), 18 integration (IT1 to IT18, against real code, the fake GitHub server and the fake database) and 3 NFR (N1 to N3), 0 end-to-end. Each row of a table-driven test is its own test. Risk 🟡 marks AC11 (timing under load) and AC18 (the logged-event half has no test seam, see item 2 of the story edit list).

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | Calls the adapter twice, omits the token, passes no deadline, or applies the file without interpreting it | The recording double asserts call count 1, all four arguments, and deep equality of `settings` with a direct `interpretTenantRules` call on the same text (with raised platform floors so constants cannot match) |
| AC2 | Looks up by feature slug, or by `product_id` alone (`ownerRepoForFeature` style) | Cross-tenant request must return `product-not-found` and the reader must not be called; the recorded SQL must carry `tenant_id` and its parameter |
| AC3 | Returns platform values for an unknown product | State must be `unreadable` and `settings` must be `null` |
| AC4 | Throws on a missing pool, or calls the network | No exception, call count 0 |
| AC5 | Treats null provider as unsupported | The reader must be called |
| AC6 | Calls GitHub for `gitlab` | Call count must be 0 |
| AC7 to AC10 | Maps 404 to `no-file` without the second step, or maps every error to one class | One test per class against the real adapter and a real HTTP response |
| AC11 | Gives each request its own full 1500 milliseconds; starts a request with no budget left | Elapsed time must be under 2000; the second request's `timeoutMs` argument must be below the first's; a budget-exhausted double must see one call |
| AC12 | Passes empty text to the interpreter (reason `the file is empty`) | Reason must be exactly `the file is over 1 MB and cannot be read` |
| AC13 | Stub returns `undefined` instead of throwing | The exact thrown message is asserted |
| AC14 | Queries before the test-mode check, or reads `NODE_ENV` once at load | `query` call count must be 0; both environments are used in one process |
| AC15 | Adds or omits a field, or sets `class` on the wrong state | `Object.keys` equality per state plus the value rules |
| AC16 | Reports `no-repository` for no product | State assertion |
| AC17 | Lets the exception escape, or reports `no-repository` | Class `lookup-failed` and no throw |
| AC18 | Uses only the session tenant, or ignores mismatch | Mismatch row must refuse and the reader count must be 0 |
| AC19 | Drops loader notices | Both kinds must be present |

---

## Coverage gaps

No acceptance criterion is left without an automated test. Nothing depends on browser layout, so there is no `CSS-layout-dependent` gap and no end-to-end tooling is needed. One half of one criterion cannot be asserted as written (the logged event of AC18); it is under "Criteria that need a story edit".

---

## Criteria that need a story edit

The story is not changed by this plan.

1. **The real implementations have no exported names.** The story names the injectable seams (`readTenantRulesFile`, `checkRepositoryReadable` and their setters) and says "the real file read has two steps over the wired `getFetchRepoPath()`", but not the function that does it, which gac-s10b1c1 must wire in `server.js`. The tests need to call it. Assumed names: `realReadTenantRulesFile({ owner, repo, token, deadline })` and `realCheckRepositoryReadable({ owner, repo, token, deadline })`, exported from `tenant-rules-reader.js`. Suggested edit: name them.
2. **AC18's event half has no seam.** AC18 says the refusal's "event reason is `tenant-mismatch`" and the architecture text says "the logged event carries `reason: 'tenant-mismatch'`", but `resolveTenantRules`' input is `{ pool, journeyTenantId, sessionTenantId, productId, token, login }` and no logger, event sink or return field is named, and AC15 fixes the result to the listed fields. The test asserts the result (`unreadable`, `tenant-mismatch`, no read made, the reader and pool never called) and N2 asserts nothing sensitive reaches the console, but it cannot assert the event reason. Suggested edit: either name an injectable logger (an optional `logger` argument) or move the event assertion to gac-s10b1c1 where the handler logs it.
3. **The form of `deadline` is not stated.** The story says the adapter receives "a deadline" and the reader computes `deadline - now()`, so the plan assumes an absolute time in milliseconds since 1970 (`Date.now() + 1500`). Suggested edit: say so.
4. **AC15's value rules cover only some fields.** The story gives values for `class`, `reason`, `settings`, `hash`, `schemaVersion` and `floors`. It gives none for `rejections`, `notRecognised`, `note`, `readAt` (type: number or text; value for states that never read), or `notices` for the non-reading states. The tests assert the 13 field names exactly (`state`, `class`, `reason`, `hash`, `schemaVersion`, `settings`, `floors`, `rejections`, `notRecognised`, `notices`, `note`, `readAt`, `appliedToVerdict`), assert `appliedToVerdict` is `false`, and assert `readAt` is set (not `null`) for `file`, `no-file` and `malformed` states that read; they assert nothing else about those fields. Suggested edit: state the values.
5. **The stub message for `checkRepositoryReadable` is not spelled out.** "Has the same stub" is read as `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.` by the stated pattern; the test asserts exactly that. Suggested edit: write it out.
6. **AC2 speaks of journeys with the same feature slug, but the resolver takes no slug.** The tests therefore use two tenants with different products and the same feature slug in the surrounding data and prove that nothing keyed by slug is consulted (the recorded SQL contains no `feature_slug`). Suggested edit: reword to "two tenants, two product ids".

No criterion is impossible; item 2 is the only one where a stated outcome cannot be observed.

---

## Test Data Strategy

**Source:** Mixed: synthetic data built by each test (rule text, products, tenants, journeys' tenant ids), a local fake GitHub server and recording doubles for the readers (mocked external service), the in-memory fake database, and the repository's shipped platform files read through the loader.
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 | Product `acme/rules-repo` for tenant `t-a`; token `tok-A-12345`; valid rule text; raised platform floors `{4, 4}` via `setPlatformDir` for the settings comparison | Synthetic | The token is a made-up string | The token is also used as the sentinel in N2 |
| AC2 | Tenants `t-a` and `t-b`; products `p-a` (`owner-a/repo-a`) and `p-b` (`owner-b/repo-b`) | Synthetic, fake database | None | |
| AC3, AC16, AC17 | A product id with no row; no product id; a throwing pool | Synthetic | None | |
| AC4 | A product row with owner set and name `null`, then both `null`; local mode (no pool, no `DATABASE_URL`) | Synthetic | None | |
| AC5, AC6 | `repo_provider` `null`, `github`, `gitlab`, `bitbucket` | Synthetic | None | |
| AC7 to AC12 | Fake GitHub routes: `governance/tenant-rules.json` file, 404, folder, symlink, 401/403/500/429, non-JSON 200, slow 404, `governance` listing with `size`, repository root listing | Fake server | None | Responses use real GitHub shapes |
| AC13, AC14 | Fresh module loads; environment variables | Synthetic | None | |
| AC15 | One resolution per state | Mixed | None | |
| AC18 | `journeyTenantId` null or set, `sessionTenantId` set or null | Synthetic | None | |
| AC19 | Platform dir with corrupt floors file and corrupt modes file | Synthetic temp dir | None | |
| NFR | Sentinel strings in rule text and in the token | Synthetic | None | |

### PCI / sensitivity constraints

None. All tokens, owners and tenants are invented.

### Gaps

None.

---

## Unit Tests

Unit tests call `resolveTenantRules` or the small modules with recording doubles; no network.

### T1: a connected repository with a file gives state `file` (AC1)

- **Verifies:** AC1
- **Precondition:** Fake database with product `p-a` of tenant `t-a` (`owner-a`, `repo-a`, provider `github`); fake reader returning `{ outcome: 'text', text: <valid rule text> }`; `NODE_ENV` `production`.
- **Action:** `resolveTenantRules({ pool, journeyTenantId: 't-a', sessionTenantId: 't-a', productId: 'p-a', token: 'tok-A-12345', login: 'ann' })`.
- **Expected result:** The reader was called exactly once with `owner` `owner-a`, `repo` `repo-a`, `token` `tok-A-12345` and a numeric `deadline` between `Date.now()` and `Date.now() + 1500` (taken before and after the call); the result's `state` is `file`, `settings.acceptanceCriteriaMinimum` is 4, `hash` is 64 hexadecimal characters, `schemaVersion` is 1, `appliedToVerdict` is `false`.
- **Edge case:** No

### T2: `settings` come from `interpretTenantRules` with the loader's floors and modes (AC1)

- **Verifies:** AC1 (and the story's rule that floors and modes come from `loadPlatformFloors()`)
- **Precondition:** As T1, with `setPlatformDir` pointing at a temp dir whose floors are `{4, 4}` and whose modes differ from the shipped ones (definition `block`); rule text sets criteria 5.
- **Action:** Resolve; separately call `interpretTenantRules(text, loadPlatformFloors().floors, loadPlatformFloors().platformModes)`.
- **Expected result:** `result.settings`, `result.rejections`, `result.notRecognised` and `result.hash` deep-equal the direct call's; `result.floors` deep-equals the loader's floors `{4, 4}`.
- **Edge case:** Yes

### T3: two tenants resolve only their own products (AC2)

- **Verifies:** AC2
- **Precondition:** Fake database holding `p-a` (tenant `t-a`, `owner-a/repo-a`) and `p-b` (tenant `t-b`, `owner-b/repo-b`); both journeys carry the same feature slug `2026-12-18-same-slug` in the surrounding data; recording reader.
- **Action:** Resolve for `(t-a, p-a)` then for `(t-b, p-b)`.
- **Expected result:** The reader's first call has owner `owner-a` and repo `repo-a`; the second `owner-b` and `repo-b`; neither call ever received the other's owner or repo.
- **Edge case:** No

### T4: one tenant cannot resolve another tenant's product (AC2, AC3)

- **Verifies:** AC2, AC3
- **Precondition:** The same two products; recording reader.
- **Action:** Resolve for `(t-a, p-b)` and for `(t-b, p-a)`.
- **Expected result:** Both results have `state` `unreadable` and `class` `product-not-found`; the reader was never called.
- **Edge case:** Yes

### T5: the lookup is keyed by tenant and product, never by slug (AC2)

- **Verifies:** AC2 (the isolation bullet)
- **Precondition:** Hand-rolled recording pool.
- **Action:** Resolve once.
- **Expected result:** Exactly one SQL statement for the product, after whitespace is collapsed and case is ignored equal to `select repo_provider, repo_owner, repo_name from products where product_id = $1 and tenant_id = $2`, with parameters `[productId, tenantId]` in that order; no recorded statement mentions `journeys` or `feature_slug`.
- **Edge case:** No

### T6: `getProductRepoForTenant` returns the row or nothing (AC2)

- **Verifies:** AC2
- **Precondition:** Pool answering with a row `{ repo_provider: null, repo_owner: 'o', repo_name: 'r' }`, and a second pool answering no rows.
- **Action:** Call `getProductRepoForTenant(pool, 't-a', 'p-a')` on each.
- **Expected result:** The first returns an object with those three values (provider `null` preserved); the second returns `null`.
- **Edge case:** Yes

### T8: product not found for the tenant (AC3)

- **Verifies:** AC3
- **Precondition:** Pool answering no rows; recording reader.
- **Action:** Resolve for product `missing`.
- **Expected result:** `state` `unreadable`, `class` `product-not-found`, `settings` `null` (no platform value applied), reader not called.
- **Edge case:** No

### T9 and T10: no repository (AC4)

- **Verifies:** AC4
- **Precondition:** T9: pool answering a row with `repo_owner` `'o'` and `repo_name` `null`, and a second assertion with both `null`. T10: local mode, no `pool` argument, `setDbPool(null)` on `export-data-source.js`, `DATABASE_URL` deleted.
- **Action:** Resolve.
- **Expected result:** `state` `no-repository`; `settings` equal the platform values (3, 3 and the shipped modes); reader and global `fetch` never called (a spy on `global.fetch` counts 0); no exception.
- **Edge case:** Yes

### T11: a null provider is treated as GitHub (AC5)

- **Verifies:** AC5
- **Precondition:** Row with owner and name set, `repo_provider` `null`; recording reader returning text. A second row with `repo_provider` `'github'`.
- **Action:** Resolve each.
- **Expected result:** The reader is called with the row's owner and repo in both; state `file`.
- **Edge case:** Yes

### T12: a provider that is not GitHub is refused (AC6)

- **Verifies:** AC6
- **Precondition:** Rows with provider `gitlab` and `bitbucket`; recording reader; spy on `global.fetch`.
- **Action:** Resolve each.
- **Expected result:** `state` `unreadable`, `class` `provider-unsupported`, `settings` `null`; reader and `fetch` never called.
- **Edge case:** Yes

### T24: the second request gets only the remaining budget (AC11)

- **Verifies:** AC11
- **Precondition:** `setFetchRepoPath(double)` where the double records its fifth argument `timeoutMs` and the time of each call, answers the first call after 400 milliseconds with a rejection of `new ArtefactNotFoundError('o/r', 'governance/tenant-rules.json')` (the real two-argument form), and answers the second call with an array. The real reader functions are wired.
- **Action:** Resolve once.
- **Expected result:** The double was called with five arguments; the first `timeoutMs` is at most 1500; the second `timeoutMs` is at most `1500 - 400 + 100` and strictly less than the first; the state is `no-file`.
- **Edge case:** Yes

### T25: no request starts when no budget is left (AC11)

- **Verifies:** AC11
- **Precondition:** A `fetchRepoPath` double that ignores `timeoutMs` and rejects the first call with `new ArtefactNotFoundError(...)` after 1600 milliseconds (a double ignores the timeout, as the story says of `setFetchRepoPath` doubles).
- **Action:** Resolve once.
- **Expected result:** The double was called exactly once; `state` `unreadable` with `class` `timeout`.
- **Edge case:** Yes

### T29 to T31: unwired readers (AC13)

- **Verifies:** AC13
- **Precondition:** Modules loaded fresh, so both seams are unwired; `NODE_ENV` set to `production` where the resolver runs.
- **Action and expected result:**
  - T29: reader unwired: resolve a valid product: `state` `unreadable`, `class` `reader-not-wired`, `settings` `null`.
  - T30: reader wired to a double returning `{ outcome: 'no-file' }`-like behaviour through the real two-step function over a `fetchRepoPath` double that rejects with `ArtefactNotFoundError` for the file, with `checkRepositoryReadable` left unwired: `class` `reader-not-wired`.
  - T31: calling the unwired `readTenantRulesFile({})` throws an error whose message is exactly `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.`, and the unwired `checkRepositoryReadable({})` throws exactly `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.`
- **Edge case:** Yes

### T32 to T35: test mode (AC14)

- **Verifies:** AC14
- **Precondition:** `NODE_ENV` `test`; fresh modules; hand-rolled pool whose `query` counts calls and, for the products query, returns no rows.
- **Action and expected result:**
  - T32: resolve a `productId` whose query would return no row, no reader wired: `state` `not-read-test-mode`; the pool's `query` count is 0; `settings` equal the platform values.
  - T33: a journey with no `productId` in test mode: `not-read-test-mode` (the test-mode answer comes first, so the state is not `no-product`); query count 0.
  - T34: `journeyTenantId` `t-a` and `sessionTenantId` `t-b` in test mode: `not-read-test-mode` (the story's order: test mode first, then the tenant check); query count 0.
  - T35: in test mode a test that wires a reader with `setReadTenantRulesFile` has it used: resolve a product with a row; the reader is called once and the state is `file`.
- **Edge case:** Yes. The test sets `NODE_ENV` per test inside one process, so an implementation that reads it once at load fails.

### T36 to T42: the resolved rules object for each state (AC15)

- **Verifies:** AC15
- **Precondition:** One resolution per row, as described.
- **Action:** Resolve; read `Object.keys(result).sort()`.
- **Expected result for every row:** the keys equal exactly `['appliedToVerdict', 'class', 'floors', 'hash', 'note', 'notices', 'notRecognised', 'reason', 'readAt', 'rejections', 'schemaVersion', 'settings', 'state']` (13 fields, sorted); `floors` equals the loader's floors; `appliedToVerdict` is `false`; plus the row's values:

| Test | State | How it is produced | Row values |
|------|-------|--------------------|-----------|
| T36 | `no-product` | no `productId`, `NODE_ENV` production | `class` and `reason` absent or `null`; `settings` platform values; `hash` `none`; `schemaVersion` `null` |
| T37 | `no-repository` | product row with no owner | as T36 |
| T38 | `no-file` | reader returns `{ outcome: 'no-file' }` | `class`, `reason` not set; `settings` platform values; `hash` `none`; `schemaVersion` `null`; `notices` includes the `no-file` notice from the interpreter is NOT required (state comes from the reader) |
| T39 | `file` | reader returns valid text | `hash` 64 hexadecimal characters; `schemaVersion` 1; `settings` not `null`; `class` and `reason` not set |
| T40 | `malformed` | reader returns text `not json`; and a second assertion for `{ outcome: 'too-large' }` | `reason` set (`not valid JSON`; and `the file is over 1 MB and cannot be read`); `settings` `null`; `class` not set; hash is 64 hexadecimal characters for the first and `none` for the too-large one |
| T41 | `unreadable` | reader returns `{ outcome: 'unreadable', class: 'fetch-failed' }` | `class` `fetch-failed`; `reason` not set; `settings` `null`; `hash` `none`; `schemaVersion` `null` |
| T42 | `not-read-test-mode` | `NODE_ENV` `test`, no reader | `settings` platform values; `hash` `none`; `schemaVersion` `null`; `class` and `reason` not set |

Rules also asserted across the seven rows: `class` is set (not `undefined` or `null`) only for `unreadable`; `reason` only for `malformed`; `settings` is `null` only for `malformed` and `unreadable`.
- **Edge case:** Yes

### T43: a journey with no product id (AC16)

- **Verifies:** AC16
- **Precondition:** `NODE_ENV` `production`; counting pool; spy on `fetch`; recording reader.
- **Action:** Resolve with `productId` `undefined`.
- **Expected result:** `state` `no-product` (not `no-repository`); platform values apply; query count 0; reader and `fetch` not called.
- **Edge case:** No

### T44 and T45: lookup failures (AC17)

- **Verifies:** AC17
- **Precondition:** T44: a pool whose `query` throws. T45: no pool argument, `setDbPool(null)`, `DATABASE_URL` set to a made-up value.
- **Action:** Resolve; the call is wrapped so a throw would fail the test.
- **Expected result:** No exception; `state` `unreadable`; `class` `lookup-failed`; `settings` `null`; not `no-repository`.
- **Edge case:** Yes

### T46 to T48: tenant identity (AC18)

- **Verifies:** AC18
- **Precondition:** Product `p-a` of tenant `t-a`; recording reader.
- **Action and expected result:**
  - T46: `journeyTenantId` `null`, `sessionTenantId` `t-a`: the session tenant is used; reader called with `owner-a`; state `file`.
  - T47: `journeyTenantId` `t-a`, `sessionTenantId` `t-b`: `state` `unreadable`, `class` `tenant-mismatch`; the pool and the reader were never called. (The logged event reason is not asserted, see item 2.)
  - T48: both `null`: `state` `unreadable`, `class` `product-not-found`.
- **Edge case:** Yes

### T49 and T50: loader notices reach the result (AC19)

- **Verifies:** AC19
- **Precondition:** `setPlatformDir` to a temp dir with a corrupt floors file and a corrupt modes file; reader returning valid text (T49) or `{ outcome: 'no-file' }` (T50).
- **Action:** Resolve.
- **Expected result:** `notices` contains one notice of kind `floors-unreadable` and one of kind `modes-unreadable`; for T49 `state` `file` and the settings never below the last resort (criteria at least 3, every mode `block`). A third assertion with valid platform files: neither kind is present.
- **Edge case:** Yes

## Integration Tests

Integration tests use the real reader functions, the real `realFetchRepoPath` and the real `ArtefactNotFoundError`/`ArtefactFetchError` classes against the fake GitHub server, wired as in the harness. Each resolves a product whose repository is `acme/rules-repo` with token `tok-A-12345`.

### IT1: the real reader reads a file with the person's token (AC1)

- **Verifies:** AC1
- **Components involved:** `resolveTenantRules`, real reader, `realFetchRepoPath`, fake server
- **Precondition:** The server serves `governance/tenant-rules.json` with valid rule text base64-encoded with 60-character lines.
- **Action:** Resolve.
- **Expected result:** One request to `/repos/acme/rules-repo/contents/governance/tenant-rules.json` with header `Authorization: Bearer tok-A-12345`; no second request; `state` `file`; `settings.acceptanceCriteriaMinimum` 4.

### IT2: the fake database understands the new query (AC2)

- **Verifies:** AC2 (the story's requirement on `fake-test-db.js`)
- **Components involved:** `getProductRepoForTenant`, `createFakeTestDb`
- **Precondition:** Fake database with two products seeded for two tenants through `INSERT INTO products` and `UPDATE products SET repo_provider = $1, repo_owner = $2, repo_name = $3 WHERE product_id = $4`.
- **Action:** Call `getProductRepoForTenant` for each tenant and product, and for the wrong tenant.
- **Expected result:** The right tenant gets its own `{ repo_provider, repo_owner, repo_name }`; the wrong tenant gets `null`; a product seeded with no provider returns `repo_provider` `null` or `undefined` (treated as null by the resolver).

### IT3: two tenants through the real stack (AC2)

- **Verifies:** AC2
- **Components involved:** resolver, fake database, real reader, fake server
- **Precondition:** Two products on two tenants pointing at different repositories on the server; each repository's file holds a different criteria minimum (4 and 6).
- **Action:** Resolve for each tenant.
- **Expected result:** Tenant A's settings say 4 and tenant B's say 6; the server saw exactly one request for each repository path and none crossed.

### IT4: a readable repository with no file (AC7)

- **Verifies:** AC7
- **Components involved:** real reader, `realFetchRepoPath`, server
- **Precondition:** The file path answers 404 and the repository root (`contents/`) answers a listing array.
- **Action:** Resolve.
- **Expected result:** Two requests (file, then root); `state` `no-file`; platform values applied.

### IT5: a repository the token cannot see (AC8)

- **Verifies:** AC8
- **Components involved:** the same
- **Precondition:** Both the file path and the root answer 404.
- **Action:** Resolve.
- **Expected result:** `state` `unreadable`, `class` `repository-not-visible`.

### IT6 to IT11: the file fetch fails, one test per row (AC9)

- **Verifies:** AC9
- **Components involved:** the same
- **Precondition and expected result:** One route per row for the file path; the root is not requested (no second request is recorded for these rows).

| Test | Server answer for the file | Expected class |
|------|----------------------------|----------------|
| IT6 | 401 with `{ message: 'Bad credentials' }` | `fetch-failed` |
| IT7 | 403 with `{ message: 'Forbidden' }` | `fetch-failed` |
| IT8 | 500 | `fetch-failed` |
| IT9 | 429 (rate limit) with `{ message: 'rate limit' }` | `fetch-failed` |
| IT10 | 200 with a body that is not JSON (`<html>`), producing a `SyntaxError` | `fetch-failed` |
| IT11 | no answer for longer than the budget (route delayed 2500 milliseconds), so `ArtefactFetchError` with `cause` `timeout` | `timeout` |

- **Edge case:** Yes. For every row `state` is `unreadable`.

### IT12 and IT13: a folder or a link at the file path (AC10)

- **Verifies:** AC10
- **Components involved:** the same
- **Precondition:** IT12: 200 with an array at the file path (a folder named `tenant-rules.json`). IT13: 200 with `{ type: 'symlink', target: '../x' }` and no `content`, so `realFetchRepoPath` throws a `TypeError`.
- **Action:** Resolve.
- **Expected result:** `state` `unreadable`, `class` `not-a-file` for both; no second request.

### IT14: one total budget across two slow requests (AC11)

- **Verifies:** AC11
- **Components involved:** the same, with real timers
- **Precondition:** The file path answers 404 after 900 milliseconds; the root listing answers after a further 900 milliseconds (so a second full 1500 milliseconds would allow it to succeed at about 1800).
- **Action:** Resolve once and measure elapsed milliseconds with `Date.now()` before and after; read the server's record.
- **Expected result:** Elapsed is under 2000 (the story's bound: 1500 plus a stated 500 tolerance); the second request was aborted by the client (the server saw the connection close before it answered); `state` `unreadable`, `class` `timeout`.
- **Edge case:** Yes. If load makes this flaky, the test retries once and fails only if both runs exceed 2000 or return another class.

### IT15 to IT17: a file over 1 MB (AC12)

- **Verifies:** AC12
- **Components involved:** the same, with the changed listing in `realFetchRepoPath`
- **Precondition and expected result:**

| Test | Server answers | Expected |
|------|----------------|----------|
| IT15 | file path: 200 `{ type: 'file', encoding: 'none', content: '', size: 1200000 }`; `governance` folder: array containing `{ name: 'tenant-rules.json', path: 'governance/tenant-rules.json', type: 'file', size: 1200000 }` | `state` `malformed`; `reason` exactly `the file is over 1 MB and cannot be read`; `settings` `null`; `hash` `none` |
| IT16 | the same with `size` 1048577 | the same result (just over the boundary) |
| IT17 | file path: 200 with `content: ''` and the folder entry `size` 1048576 (exactly 1 MB, not over) | `state` `malformed`; `reason` `the file is empty` (the empty text goes to the interpreter); `hash` is the SHA-256 of nothing |

- **Edge case:** Yes. IT17 is the boundary.

### IT18: the directory listing keeps its old fields and gains `size` (AC12, touchpoint)

- **Verifies:** AC12 (the named one-line change to `artefact-fetcher.js`)
- **Components involved:** `realFetchRepoPath`, server
- **Precondition:** A folder answer with entries carrying `name`, `path`, `type`, `size` and extra fields.
- **Action:** Call `realFetchRepoPath('o', 'r', 'governance', 'tok')`.
- **Expected result:** Each returned entry deep-equals `{ name, path, type, size }` (so the earlier three fields are unchanged and `size` is added); a file answer still returns the decoded string.

## NFR Tests

### N1: an uncached read never exceeds one deadline plus tolerance (Performance)

- **NFR addressed:** Performance (one 1500 millisecond deadline across both requests)
- **Measurement method:** A server whose file route answers 404 after 1400 milliseconds and whose root listing answers after a further 1400 milliseconds; resolve and time it.
- **Pass threshold:** Elapsed under 2000 milliseconds, class `timeout`.
- **Tool:** Node with the fake server

### N2: no token, raw path or file text in logs or messages (Security)

- **NFR addressed:** Security
- **Measurement method:** Replace `console.log`, `console.info`, `console.warn`, `console.error`, `process.stdout.write` and `process.stderr.write` with recorders; run one resolution for each of: `file`, `malformed` (rule text holding the sentinel `zzSentinelFileText`), `unreadable` for every class that can be produced with the server, `tenant-mismatch`, `product-not-found`; restore; also serialise every result with `JSON.stringify`.
- **Pass threshold:** Neither the token `tok-A-12345`, nor the path `governance/tenant-rules.json`, nor `zzSentinelFileText` appears in the recorded output or in any result's `reason`, `class` or `notices` text (the note field, which legitimately carries a valid file's note, is excluded from the sentinel check).
- **Tool:** Node

### N3: the lookup is tenant-scoped for every code path (Security)

- **NFR addressed:** Security (tenant-scoped lookup)
- **Measurement method:** Run T3's two tenants and the AC17 failure rows with a recording pool; collect every SQL statement.
- **Pass threshold:** Every statement that mentions `products` also contains `tenant_id` with the tenant as a bound parameter; none uses string concatenation of a tenant or product id (the SQL text contains no tenant or product value).
- **Tool:** Node

Accessibility and audit are "Not applicable" in the story (no screen; recording is gac-s10b2a), so there are no tests for them.

---

## Audit of the eight existing tests named by the story

The story names eight existing tests that drive `handlePostGateConfirm` with a `productId` and hand-rolled pools that answer only the old SQL. `handlePostGateConfirm` does not call `resolveTenantRules` until gac-s10b1c1, so none of them can fail in this story. The audit below is recorded for gac-s10b1c1's plan. Read from the files: only three set `NODE_ENV` to `test` (dcuf-s1, wsap-s3, wsd-s4); five do not (acdg-s1, acdg-s2, das-s1, jrf-s2, s3.3) and `npm test` does not set it (`scripts/run-all-tests.js` has no `NODE_ENV`), so for those five the resolver would not be in test mode and each needs either `process.env.NODE_ENV = 'test'` at the top or a wired reader plus a pool that answers the new products query.

| Test file | Sets `NODE_ENV` | Uses `productId` | Action for gac-s10b1c1 |
|-----------|-----------------|------------------|------------------------|
| `tests/check-acdg-s1-commit-guard.js` | No | Yes | Set test mode or wire reader and pool |
| `tests/check-acdg-s2-durability-signal.js` | No | Yes | Set test mode or wire reader and pool |
| `tests/check-das-s1-commit-artefact-git-fallback.js` | No | Yes | Set test mode or wire reader and pool |
| `tests/check-dcuf-s1-github-commit-real-completion-point.js` | Yes | Yes | None expected |
| `tests/check-jrf-s2-register-product-feature-journeys.js` | No | Yes | Set test mode or wire reader and pool |
| `tests/check-s3.3-advisory-wip-limits.js` | No | Yes | Set test mode or wire reader and pool |
| `tests/check-wsap-s3-multi-story-commit-and-no-review-rerun.js` | Yes | Yes | None expected |
| `tests/check-wsd-s4-pipeline-state-owner-repo-resolution.js` | Yes | Yes | None expected |

In this story the test file also runs T32 to T35 and N3 to prove the shortcut those eight files rely on.

---

## Out of Scope for This Test Plan

- Caching, refresh and per-person reachability (gac-s10b1b); the confirm-path refusal, its HTTP statuses and sentences, and the wiring in `server.js` with its two-tenant behavioural test (gac-s10b1c1, gac-s10b1c2).
- Recording and screens (gac-s10b2a, gac-s10b2b); applying settings to verdicts (gac-s10c stories).
- A second repository connection, a stored credential, a last known good copy; providers other than GitHub (refused and tested only as `provider-unsupported`).
- The interpretation rules themselves (gac-s10a1) and the loader's fail-closed behaviour (gac-s10a2); here they are used, not retested.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The logged event reason `tenant-mismatch` (AC18) cannot be asserted | No logger seam is named (story edit item 2) | The result and the absence of any read are asserted; the event is for gac-s10b1c1 where the handler logs |
| Real GitHub behaviour is simulated | A fake server answers the shapes the story names | The shapes follow the real API (folder array, no `content` for a link, `content: ''` for over 1 MB); a manual smoke check against a real private repository is not scripted here |
| Timing tests (AC11, N1, IT14) can flake under load | Real timers and a 500 millisecond tolerance | One retry in IT14; the budget logic is also proved without timers in T24 and T25 |
| `artefact-fetcher.js` reads `GITHUB_API_BASE_URL` at load | The base URL cannot change after load | The server starts and the variable is set before any require; the test file must be the first loader of that module in its process (each `tests/check-*.js` runs in its own process) |
| `deadline` form is assumed (absolute milliseconds) | Story edit item 3 | A different form would fail T1 and T24 loudly, which is the intent |
| The slow response body can exceed the budget | Accepted by the story: the abort timer is cleared when headers arrive | Not tested (stated as accepted) |
| An empty repository (no commits) answers 404 for the root and shows as `repository-not-visible` | Accepted by the story | Covered by IT5's shape (both 404); no separate test |
| The eight existing tests are not run against the resolver in this story | The handler does not call it yet | Audit table above; gac-s10b1c1's plan owns the check |
| `readAt` and other fields have no stated values for some states | Story edit item 4 | Only presence and the stated rules are asserted |
