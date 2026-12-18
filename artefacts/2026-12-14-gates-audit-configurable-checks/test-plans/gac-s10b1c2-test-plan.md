## Test Plan: Deliver the refusal to the board and the journey page without a database pool, and wire the real reader for two tenants

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b1c2.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), HTTP (hypertext transfer protocol), HTML (hypertext markup language), JSON (JavaScript Object Notation), vm (the Node `vm` module, which runs the board's browser script outside a browser), D37 (the repository's injectable adapter rule in CLAUDE.md). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. Proposed test file: `tests/check-gac-s10b1c2-relay-wiring.js` (plain Node, `assert`; the same file also runs as its own child process when started with the argument `--child-wiring`, so one file holds the story's tests). It drives the real board relay `handlePostBoardAdvance` in `src/web-ui/routes/products.js` over the real `handlePostGateConfirm` in `src/web-ui/routes/journey.js` (the pattern of `boardAdvance` in `tests/check-gac-s4-web-check-results.js`), the real board script from `src/web-ui/views/kanban-view.js` under `vm`, and the new wiring module `src/web-ui/modules/tenant-rules-wiring.js`. Because it requires `journey.js` it builds requests with `tests/helpers/journey-fixture.js` (Category F, `scripts/check-journey-fixture-usage.js`). There is no Playwright end-to-end test: the story names none, and the browser's own alert dialog and page layout are covered by the manual steps in the verification script.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Board Advance with no pool argument but `getDbPool()` wired reads the file and the advance succeeds | — | 2 | — | — | — | 🟢 |
| AC2 | Local mode (no pool, `DATABASE_URL` unset): state `no-repository`, advance proceeds, no exception | — | 1 | — | — | — | 🟢 |
| AC3 | Relay passes each refusal body with `reason` equal to the full message (six rows) | — | 7 | — | — | `tenant-mismatch` row is contrived, see "Criteria that need a story edit" | 🟡 |
| AC4 | Board script shows the `reason` text and not "Advance failed." | 2 | — | — | — | Regression guard: passes today | 🟡 |
| AC5 | A browser request gets a titled page with the escaped message and a back link, not raw JSON | — | 4 | — | Manual: see how it looks (verification script) | — | 🟢 |
| AC6 | Real reader wired by `wireTenantRulesReader()`; two tenants get their own, different settings through the real adapter (child process, fake GitHub server) | — | 5 | — | — | Real GitHub root listing is manual only | 🟡 |
| AC7 | `server.js` calls `wireTenantRulesReader()` under the `NODE_ENV !== 'test'` branch | 2 | — | — | — | Source scan by design | 🟢 |
| AC8 | The unwired readers throw their stated messages | 2 | — | — | — | — | 🟢 |
| AC9 | `check-gate-list.js` and the tests that run it pass after `products.js` and `journey.js` edits | — | 5 | — | — | Regression guard: passes today | 🟡 |

Test counts by kind: 6 unit (static or pure: vm board script, source scan, unwired stubs), 24 integration (real relay and handler; child process with a local fake GitHub server), 1 hygiene check, 2 NFR tests, 0 end-to-end.

---

## Coverage gaps

No acceptance criterion lacks an automated test. AC4 and AC9 cannot fail before the implementation (the board script is not edited, and the check list is correct today); each has a negative control proving it can fail. The look of the page and the browser alert are manual scenarios in the verification script.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| The root listing `.../contents/` against real GitHub | AC6 (the story's own out-of-scope note) | External-dependency | A local fake server proves the URL and the token header, not GitHub's answer for an empty repository, an organisation approval restriction or single sign-on | Manual smoke step in the verification script; not an acceptance criterion |
| How the refusal page looks and the real alert dialog | AC5, AC4 | DOM-behaviour (visual) | Plain Node does not render | The verification script shows a local way to see both; no CSS-layout-dependent criterion exists, so no 🔴 scenario |

---

## Test Data Strategy

**Source:** Synthetic (each test builds its own data); mocked external services; one local fake GitHub server for the child process
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

Parent-process tests follow `tests/check-gac-s4-web-check-results.js`: a temporary folder with passing artefacts, a fresh `journey.js`, `products.js` and `journey-store.js` per test, a journey with `setJourneyFields(id, { tenantId, productId })`, a done session, and the relay called as `products.handlePostBoardAdvance(req, res, null, relayPool, posthogStub)` where `relayPool` answers `SELECT tenant_id FROM journeys WHERE journey_id = $1` with the session's tenant (the relay's own ownership check). The relay passes no pool to the confirm handler, so the resolver's pool comes from `getDbPool()` of `src/web-ui/adapters/export-data-source.js`, which the test sets with `setDbPool(productPool)` (a fake whose `query` answers the tenant-scoped product query from a table and counts calls) or leaves `null`. The file reader and the root listing are doubles set with `setReadTenantRulesFile` and `setCheckRepositoryReadable` (gac-s10b1a), in the real shapes. `process.env.DATABASE_URL` is set or deleted by the test and restored. Tokens contain `TOKEN-CANARY`.

Refusal rows (the same setups as gac-s10b1c1, repeated here because the relay is what is under test): malformed (reader returns invalid JSON text), repository-not-visible, timeout and not-a-file (reader returns `{ outcome: 'unreadable', class }`), lookup-failed (no pool wired while `DATABASE_URL` is set, which is exactly the relay's own risk), and tenant-mismatch (the relay's database row says the session's tenant but the in-memory journey's `tenantId` is another tenant: the only way the relay's own check lets it through; see the story-edit note). The expected `reason` strings are built from the sentence table in gac-s10b1c1 (copied into constants in this file).

The child-process test (AC6): the parent starts a local HTTP server on `127.0.0.1` with an ephemeral port that serves exactly `GET /repos/org-a/rules-a/contents/governance/tenant-rules.json`, `GET /repos/org-a/rules-a/contents/`, the same two for `org-b/rules-b`, and answers 404 JSON to anything else (including both URLs for `org-c/rules-c`). Each answer is checked against the `Authorization: Bearer <token>` header: tenant A's token is accepted only for org-a, tenant B's only for org-b. File A: `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4,"givenWhenThenMinimum":4},"note":"NOTE-A"}`; file B: criteria 6, Given/When/Then 5, note `NOTE-B`. Every request is logged (method, path, token) for assertions. The child is `process.execPath` running this same test file with `--child-wiring <port>`; before any `require` it sets `process.env.GITHUB_API_BASE_URL = 'http://127.0.0.1:<port>'` (artefact-fetcher reads it when first loaded) and `NODE_ENV=test`, wraps `globalThis.fetch` so any URL whose host is not `127.0.0.1` throws (so the real network can never be reached even by mistake), calls `setFetchRepoPath(realFetchRepoPath)` itself (server.js wires it only outside test mode), then `wireTenantRulesReader()`, then confirms a stage for each tenant through the real `handlePostGateConfirm` with a spy on `runAndRecord` capturing `rules`, and prints one JSON result line per step to stdout. The parent parses the lines and asserts.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC2 | Journey with product, relay pool, product pool or none | Synthetic | None | |
| AC3, AC4, AC5 | Six refusal setups and their messages | Synthetic | None | |
| AC6 | Local fake GitHub server, three products (two readable, one invisible) | Synthetic | Made-up tokens | Loopback only |
| AC7 | Source text of `server.js` | Repository file | None | Read only |
| AC8, AC9 | Fresh reader module; `governance/check-list.json` | Repository files | None | Read only |

### PCI / sensitivity constraints

None. Tokens are made-up strings.

### Gaps

None.

---

## Unit Tests

### U1: the board script shows the refusal text from `reason`, for all six messages

- **Verifies:** AC4
- **Precondition:** The board script extracted from `_renderKanbanColumns({ columns: [{ stage: 'review', cards: [] }] })` (the `boardScript()` helper of the gac-s4 test); the function `_kbAdvanceErrorMessage` is run under `vm.runInContext` after slicing the script from `function _kbAdvanceErrorMessage` to the next top-level comment
- **Action:** Call it with `{ error: 'rule-file-unreadable', reason: <message> }` for each of the six full messages
- **Expected result:** It returns exactly the message, never `Advance failed.`
- **Caught if broken:** An edit to `kanban-view.js` that stops showing `reason` fails. Regression guard: it passes today because the file is not edited, so it can only fail if someone edits the file; the story says that file is a test target only

### U2: negative control, a body with no `reason` shows "Advance failed."

- **Verifies:** AC4 (proves why the relay must set `reason`)
- **Action:** Call `_kbAdvanceErrorMessage({ error: 'advance-failed', detail: '{"error":"rule-file-malformed"}' })`
- **Expected result:** `Advance failed.`
- **Caught if broken:** If the board began showing raw `detail` the control and the story's premise would change and the plan is revisited

### U3: the `server.js` call sits under the non-test branch

- **Verifies:** AC7
- **Precondition:** The text of `src/web-ui/server.js` with comment lines removed
- **Action:** Find every `wireTenantRulesReader()` call; for the call, find the enclosing block by brace counting and read its `if` header
- **Expected result:** Exactly one call; its nearest enclosing `if` header is `if (process.env.NODE_ENV !== 'test')` (with or without a trailing `|| ...`); the file also requires `./modules/tenant-rules-wiring`
- **Caught if broken:** No call, a call at top level (which would wire in test mode and defeat the test-mode state), a call inside a `=== 'test'` block, or two calls fail
- **Edge case:** `server.js` cannot be required twice in one process, so this is a source scan by the story's own design; the behaviour is proven by T-AC6

### U4: the scan itself can fail (negative control for U3)

- **Verifies:** AC7
- **Action:** Apply the same scan function to three synthetic strings: call inside the non-test branch (passes), call outside any branch (fails), call inside `if (process.env.NODE_ENV === 'test')` (fails)
- **Expected result:** pass, fail, fail
- **Caught if broken:** A scan that accepts any text containing the call name

### U5: the unwired file reader throws its stated message

- **Verifies:** AC8
- **Precondition:** Fresh `require` of `src/web-ui/adapters/tenant-rules-reader.js`, nothing wired
- **Action:** `await readTenantRulesFile({ owner: 'o', repo: 'r', token: 't', deadline: Date.now() + 1500 })` inside try and catch (so a synchronous throw and a rejection are both caught)
- **Expected result:** It throws `Adapter not wired: readTenantRulesFile. Call setReadTenantRulesFile() with a real implementation before use.` and does not return an empty or default value
- **Caught if broken:** A stub that returns `{ outcome: 'no-file' }` (a silent default) fails

### U6: the unwired root listing throws its stated message

- **Verifies:** AC8
- **Action:** As U5 for `checkRepositoryReadable`
- **Expected result:** It throws `Adapter not wired: checkRepositoryReadable. Call setCheckRepositoryReadable() with a real implementation before use.` (message by the same rule as the reader's; gac-s10b1a says the stub is "the same")
- **Caught if broken:** A silent default fails

---

## Integration Tests

### I1: the relay with no pool argument reads the file through `getDbPool()` and the advance succeeds

- **Verifies:** AC1
- **Components involved:** `handlePostBoardAdvance`, `handlePostGateConfirm`, `resolveTenantRules`, `export-data-source.js` pool, reader double
- **Precondition:** Journey at `discovery` with a product that has owner `acme` and repo `rules`; `setDbPool(productPool)`; reader returns a valid file; passing artefact; the relay is called exactly as production does (no pool reaches the confirm handler)
- **Action:** Press Advance through the relay
- **Expected result:** Status 200 and body `{ advanced: true, stage: 'benefit-metric' }`; the reader was called once with owner `acme`, repo `rules` and the session token; the `runAndRecord` spy received `rules.state` `file`; the product query ran once with `[productId, tenantId]`
- **Caught if broken:** A resolver that does not fall back to `getDbPool()` finds no pool: the state would be `no-repository` or `lookup-failed` and the reader would not be called, so the reader-called assertion fails (the advance alone would not reveal the bug)

### I2: the same with `DATABASE_URL` set

- **Verifies:** AC1
- **Precondition:** As I1 with `process.env.DATABASE_URL` set to a made-up value (the pool is still the fake)
- **Expected result:** As I1
- **Caught if broken:** A resolver that treats a set `DATABASE_URL` as a reason to use some other pool fails

### I3: local mode proceeds with `no-repository` and no exception

- **Verifies:** AC2
- **Precondition:** `setDbPool(null)`, `delete process.env.DATABASE_URL`, journey with a product id, reader double that would refuse if called
- **Action:** Press Advance
- **Expected result:** 200, `advanced: true`; the reader and listing doubles were not called; the `runAndRecord` spy received `rules.state` `no-repository`; nothing threw (the call completed)
- **Caught if broken:** A missing pool treated as a lookup failure refuses local development; a thrown exception fails

### Table: AC3, the relay hands the board the full message in `reason`

Common expected result: the relay's status equals the refusal's status (assumption: the relay keeps the status; the board only needs it not to be 2xx); the body has `error` equal to the row's error and `reason` exactly equal to the full refusal message (the same constants as gac-s10b1c1's AC8 rows); the board's `r.ok` would be false.

| Test | Row | Status | `error` |
|------|-----|--------|---------|
| I4 | malformed | 422 | `rule-file-malformed` |
| I5 | repository-not-visible | 502 | `rule-file-unreadable` |
| I6 | timeout | 504 | `rule-file-unreadable` |
| I7 | not-a-file | 422 | `rule-file-unreadable` |
| I8 | tenant-mismatch (contrived, see below) | 404 | `rule-file-unreadable` |
| I9 | lookup-failed (no pool wired while `DATABASE_URL` is set) | 503 | `rule-file-unreadable` |

- **Verifies:** AC3
- **Caught if broken:** The existing 422 branch passes the body through without `reason`, the 404 branch replaces it with `{ error: 'not found' }`, and the 5xx branch turns it into `{ error: 'advance-failed', detail }`; each row fails for the branch it hits. A relay that sets `reason` to the short error code fails the exact-text assertion

### I10: relay branches for other failures are unchanged

- **Verifies:** AC3 (no over-broad pass-through)
- **Action:** Three runs: a missing journey (the relay's own 404), a confirm that answers 502 with body `{ error: 'artefact-commit-failed', ... }` (the story leaves this flaw alone), and a definition-of-ready validation 422 (`validation-failed`)
- **Expected result:** `{ error: 'not found' }`; `{ error: 'advance-failed', detail: <raw body> }`; the 422 body with `error: 'validation-failed'`, `gateUrl` and `gateName` as `tests/check-gac-s4-web-check-results.js` B5 and LOW5 expect
- **Caught if broken:** A relay that passes every 4xx or 5xx body through, or that sets `reason` for all of them, changes these

### I11: the journey form's refusal is a titled page for a browser (malformed)

- **Verifies:** AC5
- **Precondition:** Checked stage, reader returns malformed text, request header `accept: 'text/html,application/xhtml+xml'`, handler called with a fake pool (nav queries answered `{ rows: [] }`)
- **Expected result:** The status is the refusal's (422); `Content-Type` starts `text/html`; the body contains a non-empty `<title>` and an `<h1>`; contains the full message text (HTML-escaped form); contains an `<a href="/...">` whose text includes `Back`; is not parseable as JSON
- **Caught if broken:** Raw JSON (the case the story names) fails the content-type and title assertions

### I12: the same for an unreadable refusal (`repository-not-visible`, 502)

- **Verifies:** AC5
- **Expected result:** As I11 with status 502

### I13: the message is escaped on the page (defence in depth)

- **Verifies:** AC5 and the NFR security (everything shown is escaped)
- **Precondition:** The `resolveTenantRules` spy (installed before `journey.js` is required) is made to return `{ state: 'malformed', reason: '<img src=x onerror=alert(1)>', ... }`, a value the real resolver cannot produce but which proves the page escapes whatever it is given
- **Expected result:** The body contains `&lt;img` and does not contain `<img src=x`
- **Caught if broken:** A page built by string concatenation without escaping fails

### I14: a non-browser request still gets JSON, and the page works with no pool

- **Verifies:** AC5 (no regression; `Accept` missing or `application/json` gets the JSON refusal) and the relay case where the handler has no pool and is asked for a page
- **Action:** Same refusal with no `Accept`, with `application/json`, and with `text/html` and no pool argument
- **Expected result:** The first two are JSON bodies with `error`, `message`, `detail`; the third is a titled page rendered without the navigation wrapper (no exception)
- **Caught if broken:** Always returning a page breaks scripted callers; requiring a pool for the page throws

### T-AC6 (five tests, one child process run): the real adapter reads two tenants' own files

The parent starts the fake GitHub server, runs the child once (or once per test, at the builder's choice, with the server logging per run), and asserts the following on the child's printed results and the server's request log.

- **I15 two tenants, different effective settings.** Expected: tenant A's confirm hands `runAndRecord` `rules.state` `file` with criteria 4, Given/When/Then 4 and note `NOTE-A`; tenant B's has criteria 6, Given/When/Then 5 and `NOTE-B`; the two `hash` values differ. Verifies AC6. Caught if broken: a wiring that reads one fixed repository, ignores the product, or caches across tenants returns the same settings for both.
- **I16 each tenant's own token and URL.** Expected: the server log shows the file request for `org-a/rules-a` carrying only tenant A's token and the file request for `org-b/rules-b` carrying only tenant B's; no request for another tenant's repository carries the wrong token. Verifies AC6. Caught if broken: a service credential or the wrong person's token fails this.
- **I17 the second person's reachability check goes through the real root listing.** Expected: in the child a second person of tenant A confirms after the first (cache hit); the log shows exactly one `GET /repos/org-a/rules-a/contents/` with that person's token, and the result is `file`. Verifies AC6 and the wiring of `checkRepositoryReadable`. Caught if broken: an unwired or mis-wired listing throws `Adapter not wired` or requests the wrong path.
- **I18 an invisible repository is refused through the real adapter.** Expected: tenant C's product (`org-c/rules-c`, 404 on both URLs) is refused with status 502 and error `rule-file-unreadable` and detail `repository-not-visible`. Verifies AC6 (the real classification of a 404 on the file then on the listing). Caught if broken: a wiring that maps a 404 to `no-file` lets the stage through.
- **I19 the real network is never reached.** Expected: the child's fetch guard never threw for a non-loopback host, every logged request was to `127.0.0.1`, and the server log contains no unexpected path. Verifies the data strategy's promise. Caught if broken: a request to any other host or path fails.

The child also prints, before its confirms, that `readTenantRulesFile` no longer throws `Adapter not wired` after `wireTenantRulesReader()` (D37 part 4 asks for behaviour, not a reference check; the confirms above are that behaviour).

### Table: AC9, the check list still matches after `products.js` and `journey.js` edits

| Test | What it does |
|------|--------------|
| I20 | `node scripts/check-gate-list.js` as a child process exits 0 |
| I21 | For every entry in `governance/check-list.json` whose `source.file` is `src/web-ui/routes/products.js` or `src/web-ui/routes/journey.js`, the line at `source.line` of the real file contains `source.text` |
| I22 | Negative control: insert one blank line at the top of the in-memory text of each of those two files and re-apply I21; at least one entry fails for each file |
| I23 | `node tests/check-gac-s4-web-check-results.js` exits 0 |
| I24 | `node tests/check-gac-s1-check-list.js` exits 0 |

- **Verifies:** AC9. Regression guards that pass today and fail only if a cited line moves or stops quoting its text without the check list being updated; I22 proves they can fail.

### I25: the new test file does not hand-roll a request (hygiene)

- **Verifies:** the Category F rule (touchpoint)
- **Action:** `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b1c2-relay-wiring.js`
- **Expected result:** Exit 0

---

## NFR Tests

### N1: the relay and the page never expose a token and escape what they show

- **NFR addressed:** Security (the relay and page escape and never expose a token)
- **Measurement method:** Run all six relay refusals and the two page refusals with a session token containing `TOKEN-CANARY`; search every relay body, page body and captured log line
- **Pass threshold:** Zero matches of `TOKEN-CANARY`; the page contains no unescaped `<` from message text (also I13)
- **Tool:** Node assert

### N2: the refusal page is a titled page with a back link, in reading order

- **NFR addressed:** Accessibility
- **Measurement method:** In the page from I11, check `<title>`, then `<h1>`, then the message paragraph, then the back link, by position in the text
- **Pass threshold:** Positions strictly increase; the back link text contains `Back`
- **Tool:** Node assert

Performance: "no addition beyond gac-s10b1c1": no new test, stated. Audit: not applicable here (stated in the story). Tenant isolation through the real adapter is asserted by I15 to I18.

---

## Out of Scope for This Test Plan

- The handler, the statuses, the messages and the stories route (gac-s10b1c1); resolving and caching (gac-s10b1a, gac-s10b1b); recording and the view (gac-s10b2a, gac-s10b2b).
- Any change to `kanban-view.js` (it must stay unedited; U1 and U2 only read it).
- The root listing against real GitHub (manual smoke step in the verification script).

---

## Criteria that need a story edit

1. **AC3, the `tenant-mismatch` 404 row, is not reachable the way the row implies.** The relay's own first step (`SELECT tenant_id FROM journeys WHERE journey_id = $1`, compared with the session's tenant, answering `{ error: 'not found' }`) refuses a journey of another tenant before the confirm handler ever runs. A `tenant-mismatch` refusal can only reach the relay's pass-through if the database row says the session's tenant while the in-memory journey says another, which are two stores that should agree. I8 builds exactly that contrived disagreement so the 404 branch is exercised. Suggested edit: drop the row, or state that it is a pass-through guard for inconsistent stores, not a user scenario.
2. **AC4 passes before any code is written** (the story says `kanban-view.js` is not edited). It is a characterisation test with a negative control (U2), not a failing test. Suggested edit: none needed; noted so a reviewer does not read a passing test as a defect.
3. **AC3 does not say whether the relay keeps the refusal's HTTP status.** The tests assume it does (I4 to I9). Suggested edit: add "with the same status".
4. **Interface not named (decide at definition of ready):** the exported name of the real implementations of the reader and the root listing that `wireTenantRulesReader()` wires; the exact stub message of `checkRepositoryReadable` (assumed by analogy with the reader's); the form in which the HTML page's status is sent (assumed to equal the refusal's status, as the definition-of-ready page does).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The child process needs a free local port and a few seconds | Runs a second Node process | Ephemeral port, 15 second timeout, the child is killed in a `finally` |
| `GITHUB_API_BASE_URL` is read when `artefact-fetcher.js` first loads | Cannot be changed in the parent after load | Set in the child before any `require`; the parent never loads the module for this test |
| The real GitHub root listing, an empty repository (404), organisation approval or single sign-on answering 403 | Only real GitHub answers these | Manual smoke step and the "cannot be seen locally" list in the verification script |
| Page look and the real browser alert | Plain Node does not render | Verification script, local sample method |
| AC9 and AC4 cannot fail now | No code edit is expected for AC4; check list is correct today | Negative controls U2 and I22 |
| Several server machines | Not applicable to this story | Covered by gac-s10b1b's untested note |
| Manual aids in the same test file: `--write-samples <folder>` (writes the real refusal page for two kinds and one board sample page per kind, using the real relay output and the real board script with a stubbed network) and `--serve-fake-github <port> <variant>` (the same loopback fake server as AC6) | The verification script needs a way for a non-engineer to see the page and the alert locally without a database | Proposed, not acceptance criteria and not tests; the definition of ready decides whether to include them. The verification script says what to do if they are absent |
