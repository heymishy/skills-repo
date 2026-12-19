## Test Plan: Point a refused move on at the refresh control, and bound the cost of the live read on the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b2.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 8 (`review/gac-s10b2b2-review-8.md`; 0 HIGH). Run 7 (`review/gac-s10b2b2-review-7.md`) findings 7-H1, 7-H2, 7-M1 to 7-M6 and 7-L1 to 7-L4 are answered in the story. The sibling story gac-s10b2b1 (the view, its notices and the refresh control) is released with this one; this plan builds on its seams (`deps.resolveTenantRules`, `deps.mayConfirm`, the named function `readRulesForView` in `routes/gates.js`, the wording module `rule-file-wording.js`).

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), JSON (JavaScript Object Notation), HTTP (hypertext transfer protocol), HTML (hypertext markup language), UUID (universally unique identifier, the product id format), CSRF (cross-site request forgery token), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), B2, B3 and B4 (items in the owner confirmations file `reference/gac-s10-group2-owner-confirmations.md`, not the CLAUDE.md layout rule), T46 (test 46 of `tests/check-gac-s10b1c1-confirm-refusal.js`), the eight classes (`repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `provider-unsupported`, `lookup-failed` and a malformed file), the two classes (`tenant-mismatch` and `product-not-found`), the refresh sentence (` Or press refresh on the gates view for this product.`). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one new file for the story):** `tests/check-gac-s10b2b2-refresh-link-and-memo.js` (plain Node, built-in `assert`, the same shape as `tests/check-gac-s10b1c1-confirm-refusal.js` and `tests/check-gac-s10b1c2-relay-wiring.js`, whose helpers (`harness`, `confirm`, `refuseBody`, `rowSetup`, `makePool`, `boardMessageFn`) the builder reuses by copy; the new file does not import from another test file). Two merged test files also change; they are listed in the section "Merged tests that change" below and nowhere else. Tests that read committed files (`governance/check-list.json`, `src/web-ui/routes/journey.js`, the two merged test files, `tests/check-gac-s10c2-web-modes.js`) normalise CRLF to LF before comparing (`text.replace(/\r\n/g, '\n')`, the same `norm` helper `tests/check-gac-s10c2-web-modes.js` uses), so Windows checkouts pass. Because the file requires `src/web-ui/routes/journey.js`, it builds every request with `journeyFixture` from `tests/helpers/journey-fixture.js` (Category F: `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2b2-refresh-link-and-memo.js`, test T62). No Playwright spec: no criterion needs a browser to render layout.

**Injectable clock and timer seams (no test waits 1.7 seconds except T36).** Every time limit is driven through a seam: `deps.resolveTimeoutMs` (a short value such as 50), `deps.setTimer` and `deps.clearTimer` (spies that record the delay and the handle, and may fire the callback at once), and the memo's `setClock(fn)` (a fake clock the test advances by hand). T36 is the only test that uses the real default and the real clock, is marked `TIMING`, and takes about 1.7 seconds.

**Proposed fixture files:** none committed. Rule file text, journeys, pools and reader doubles are built at run time in memory or in a temporary folder.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Eight classes, journey with a UUID product: message ends with the refresh sentence, body carries `refreshUrl` equal to `/gates?product=<productId>` | - | 11 (T10 to T18, T20, T25) | - | - | - | Low |
| AC1a | Product id not a UUID: no sentence, no `refreshUrl` | - | 2 (T19, T23) | - | - | - | Low |
| AC2 | Browser page: escaped message unchanged in first paragraph, second paragraph one link with the visible text and the `href`; none for the two classes | - | 3 (T21, T22, T23) | - | - | Markup assertion only (no layout), see B2 note | Low |
| AC3 | `tenant-mismatch` and `product-not-found`: no refresh, no `refreshUrl` | - | 2 (T22, T24) | - | - | - | Low |
| AC4 | `tests/check-gac-s10b1c1-confirm-refusal.js`: T46 reversed for eight, kept for two; key set T9 to T18 as listed | - | 2 (T54, T56) | - | - | Regression guard on a changed merged file | Medium |
| AC4a | Every other `expectedMessage` expectation in the two merged files matches; web-modes file passes unchanged | - | 4 (T55, T56, T57, T58) | - | - | Regression guard | Medium |
| AC4b | `node scripts/check-gate-list.js` passes with every moved line updated | - | 3 (T59, T60, T61) | - | - | Regression guard: passes today, must still pass | Medium |
| AC5 | Board relay carries `refreshUrl` for the eight and not for the two; sentence reaches the board as text | - | 4 (T27, T28, T29, T30) | - | - | - | Low |
| AC6 | Never-answering reader with `deps.resolveTimeoutMs` 50: complete page, `Could not read` with the `timeout` sentence, every timer cleared; default 1700; one timing test | - | 6 (T31, T32, T33, T34, T35, T36) | - | - | - | Medium |
| AC7 | Second open within 10 seconds: resolver called once in total | - | 3 (T34, T37, T39) | - | - | - | Low |
| AC7a | After 10 seconds on the memo's injected clock: resolver called again | 1 (T2) | 1 (T38) | - | - | - | Low |
| AC8 | Unreadable product with a memory, then a refresh that reads the file (through the wired reader adapter): no `Could not read` notice; upper-case form value clears the lower-case entry | - | 3 (T43, T44, T53) | - | - | - | Medium |
| AC8a | Other outcomes (`too-soon`, `failed` including a thrown error, `no-repository`) clear the memory before the view reads; 302, CSRF refusal and both 404 cases clear nothing | - | 8 (T45 to T52) | - | - | - | Medium |
| AC9 | Two people or two products: one memory does not affect the other | 1 (T3) | 2 (T40, T53) | - | - | - | Low |
| AC9a | 501 distinct keys: `size()` 500, first key gone, stored keys and values hold neither the token canary nor file text | 2 (T7, T8) | - | - | - | Needs a `Map.prototype.set` spy to see stored keys, see Coverage gaps | Medium |
| AC10 | Six states other than `unreadable` (file, no file, no repository, malformed, not-read-test-mode, no-product): opened twice, nothing memoised | - | 1 (T42, six rows) | - | - | - | Low |
| Rules outside the ACs | Memory interface and key rules (B4): six exports, key with tenant, lower-cased product, login; empty login; oldest dropped; default clock; token never stored; link from validated address only; single source for the refresh sentence; hygiene (Category F, design tokens) | 6 (T1, T4, T5, T6, T9, T8) | 2 (T41, T26) | - | - | - | Low |
| NFR | Performance (at most two reads then none for 10 seconds; page complete within 2000 milliseconds), security (no token in memo, message, page or relay body; tenant in key; link from a UUID), accessibility (link has visible text, keyboard reachable), audit not applicable | - | 3 (N1, N2, N3) | - | - | Real network not reached | Low |

Test counts by kind: 9 unit (T1 to T9: the memo module on its own, with the injected clock), 44 integration (T10 to T53: T10 to T26 through the real gate-confirm and stories handlers, T27 to T30 through the real board relay, T31 to T42 through the real `handleGetGates` with doubles at the resolver, timer and reader seams, T43 to T53 through the real `handlePostRulesRefresh` and the wired reader adapter), 11 hygiene or regression checks (T54 to T64), 3 NFR tests (N1 to N3), 0 end-to-end. T1 to T64 are the numbered tests (9 + 44 + 11 = 64); the NFR tests are N1 to N3. The non-functional count is 3.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | The sentence is added to only some of the eight classes, or the malformed refusal forgets it | T10 to T17 (one test per class) compare the whole message with the exact expected text |
| AC1 | The sentence is placed before the tail, so the message does not end with it | T10 to T17 compare the exact text, so the order is pinned |
| AC1 | `refreshUrl` built from the request or the file rather than the journey's product id, or missing the `/gates?product=` prefix | T10 to T17 compare the exact value; T23 uses hostile ids |
| AC1 | Key set of the body changed for the wrong rows | T18 asserts `['detail','error','message','refreshUrl']` for the eight; T24 asserts the three keys for the two |
| AC1 | Upper-case UUID used as given in the link | T20 asserts the link carries the lower-cased id |
| AC1a | The sentence and link shown for a product id that is not a UUID | T19 (JSON) and T23 (page) |
| AC2 | The link is inside the first paragraph, the message is cut, or the link text differs | T21 asserts the first paragraph holds the whole escaped message and the second paragraph one anchor with the exact visible text |
| AC2 | The link written for `tenant-mismatch` or `product-not-found` | T22 |
| AC2 | The `href` is not escaped as an attribute, or carries anything but the validated address | T23 hostile ids and a quote-bearing id; T21 compares the whole `href` |
| AC3 | The sentence added to every class by a loop that forgets the two | T22 and T24 |
| AC4 | The merged T46 left asserting that no refusal mentions refresh, so it fails after the build | T54 reads the file text and asserts the reversed and kept assertions are written; T56 runs the file |
| AC4a | `expectedMessage` in a merged file not updated | T55 asserts the helper text; T56 and T57 run the files and fail on the first message comparison |
| AC4a | The web-modes file edited to make it pass | T58 asserts the file holds no refresh sentence and runs it |
| AC4b | A cited line in `check-list.json` not moved after the edits to `journey.js` | T59 and T60 fail; T61 proves the check can fail |
| AC5 | The relay builds a new body from `error`, `reason`, `message` and `detail` and drops `refreshUrl` | T27 |
| AC5 | `refreshUrl` passed through whatever its value (an off-site address, a number, a script address) | T29 |
| AC5 | A link added on the board | T30 asserts the board's text carries the sentence and no markup |
| AC6 | No race: a reader that never answers holds the page | T31 and T36 (the page must complete) |
| AC6 | Timer started and never cleared when the resolver answers first | T31 and T32 count started against cleared |
| AC6 | Default delay not 1700 | T32 reads the delay given to `deps.setTimer` |
| AC6 | A late answer throws (unhandled rejection) or overwrites the shown class | T33 |
| AC6 | A resolver that throws gives a blank block or an error page | T35 |
| AC7 | The memory is never read, or read after the resolver call | T37 and T39 count resolver calls and spy on the read order |
| AC7 | Lost race not stored, so each reload waits again | T34 |
| AC7a | An entry valid at exactly 10000 milliseconds | T2 (unit) and T38 test 9999 valid and 10000 expired |
| AC8 | The refresh handler does not clear, or clears before it knows the outcome is not `not-found` | T43, T52 |
| AC8 | The clear uses the form value as typed, so an upper-case id leaves the entry | T44 |
| AC8a | Clearing missed for one outcome | T45 (`too-soon`), T46 and T47 (`failed`, thrown), T48 (`no-repository`) |
| AC8a | A refusal path that clears (302, CSRF, 404) | T49 to T52 assert the entry is still there |
| AC8a | The clear happens after the redirect is written | T53 |
| AC9 | The key leaves out the tenant, the product or the login | T3 (unit) and T40 (through the view) |
| AC9 | A delimiter collision (`a|b`,`c` against `a`,`b|c`) | T4 |
| AC9a | No cap, a cap on the wrong number, or the newest dropped | T7 |
| AC9a | The token or file text kept in an entry | T8 |
| AC10 | A state other than `unreadable` memoised | T42 asserts two resolver calls and `size()` 0 for each of six rows |
| B4 | An empty login stored or read | T5 and T41 |

---

## Merged tests that change

This is an explicit, listed contract change made inside this story and no other (story, "Merged tests that change, listed (7-H1)"). The builder treats every line below as in scope; no other assertion in either file changes. Line numbers were read from the merged files in this worktree on 2026-12-19; they are the lines before the story's build. All edits keep the files plain Node and keep their harnesses.

### `tests/check-gac-s10b1c1-confirm-refusal.js`

| Line (before build) | Merged assertion | Change |
|---------------------|------------------|--------|
| 221 to 224 | `function expectedMessage(row, reason)` (the two returns at lines 222 and 223) | Append the refresh sentence to both returns for the eight classes (the malformed row and every unreadable row except `tenant-mismatch` and `product-not-found`); return unchanged for those two. Hold the sentence in one constant `REFRESH = ' Or press refresh on the gates view for this product.'` and one set `EIGHT` of the eight class names |
| 257 | `assert.deepStrictEqual(Object.keys(b).sort(), ['detail', 'error', 'message']);` inside the test at lines 251 to 261 (T9 to T18, one per row of `ROWS`) | Becomes `['detail', 'error', 'message', 'refreshUrl']` for the eight classes; stays as it is for `tenant-mismatch` and `product-not-found`. Add for the eight: `assert.strictEqual(b.refreshUrl, '/gates?product=' + PRODUCT_ID)`; for the two: `assert.ok(!('refreshUrl' in b))` |
| 360 to 365 (assertion at 363) | T36 to T45 `AC8 <row>: the exact message`, `assert.strictEqual(refuseBody(r).message, expectedMessage(row))` | No edit to the lines: they change only because the helper at 221 changes, so each of the ten tests now expects the sentence for the eight and not for the two |
| 367 to 372 (assertion at 370) | `T46 AC9 no refusal mentions refresh`: `assert.ok(!/refresh/i.test(r.text), row)` for all ten rows | REVERSED for the eight (the message ends with the refresh sentence and the body carries `refreshUrl`) and KEPT for `tenant-mismatch` and `product-not-found` (no `refresh` in the text, case-insensitive). Rename the test to say so, for example `T46 AC9 the eight classes point at refresh, the two do not` |
| 400 to 407 (assertion at 404) | T49 (`malformed`), T50 (`repository-not-visible`), T51 (`tenant-mismatch`) on the stories route: `assert.strictEqual(refuseBody(r).message, expectedMessage(row))` | No edit to the lines: T49 and T50 now expect the sentence through the helper; T51 (`tenant-mismatch`) is unchanged in effect |

Lines that look related and do NOT change: 319 (T24 and T25 test `indexOf(TAIL.trim())`, still true), 344 and 352 and 356 (T27 to T35 test `startsWith`, still true), 296 (T64 asserts `detail` only), 375 to 387 (T47 and T48 assert status and no redirect). Lines 441 to 470 (T58 to T60, the check list citation tests) pass again only after the `governance/check-list.json` update.

### `tests/check-gac-s10b1c2-relay-wiring.js`

| Line (before build) | Merged assertion | Change |
|---------------------|------------------|--------|
| 57 | `const expectedMessage = (row) => (...)` (a one-line helper over the five rows of `SENTENCES`: `malformed`, `repository-not-visible`, `timeout`, `not-a-file`, `lookup-failed`) | Append the refresh sentence in both branches (all five rows are among the eight classes). Add a constant `REFRESH` next to `TAIL` (line 39) |
| 384 to 395 (assertions at 390, 391 and 393) | I4 to I8 `AC3 <row>: the relay keeps <status> and sets reason to the full message`: `r.body.reason`, `r.body.message` and `boardMessageFn()(r.body)` all compared with `expectedMessage(row)` | No edit to those three lines (the helper changes them). ADD after line 391: `assert.strictEqual(r.body.refreshUrl, '/gates?product=' + PRODUCT_ID)`, so the relay tests gain the "refreshUrl is carried" assertion for the eight. The story also asks for "not for the two"; see "Story problems" in the notes: this file's harness has no row for the two classes, so that half is covered by T28 in the new file |
| 444 to 455 (assertion at 452; line 450 builds `escaped`) | `assertTitledPage`, used by I11 (lines 456 to 459, `malformed`) and I12 (lines 460 to 463, `repository-not-visible`): `decoded.indexOf(expectedMessage(row)) !== -1` | No edit to the lines: they change only because the helper at 57 changes, and the page still holds the whole message contiguously in its first paragraph. The back link regex at line 454 must still match (the new link is a separate anchor) |
| 320 to 325 (assertion at 323 and the loop it feeds) | U1 `AC4 the board script shows the reason text for all five messages`: `const msg = expectedMessage(row)` | Not named in the story's list; it changes through the helper at line 57 and still passes, because the board script shows `reason` as plain text. Listed here so the builder is not surprised when U1 now carries the sentence |

Lines that look related and do NOT change: 396 to 412 (I9, a refusal with no message is not passed through), 413 to 440 (I10, other relay branches unchanged: the `validation-failed` body must still equal exactly `{ error, gateUrl, gateName }`), 464 to 475 (I13, the escaping test), 605 to 612 (N2, reading order: the refusal page's `Back` link stays the last `Back` on the page).

### `tests/check-gac-s10c2-web-modes.js`

Unchanged (AC4a). Its sentence belongs to the organisation block-mode refusal, a different message. T58 asserts the file is unchanged in the one way a test can (it holds no refresh sentence and no `refreshUrl`) and that it exits 0.

### `governance/check-list.json`

14 entries cite `src/web-ui/routes/journey.js`; the story's edits to `_readRulesForJourney` and `_sendRuleFileRefusal` move cited lines. The builder updates every moved line and runs `node scripts/check-gate-list.js` after each edit (T59 to T61).

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout (see the B2 note below), so no gap carries the `CSS-layout-dependent` type.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Stored keys and values of the memo are not observable through its six exported functions | AC9a | Untestable-by-nature as written | `get`, `set`, `clear`, `setClock`, `reset` and `size` do not list what is held, so "neither the token canary nor file text in the stored keys and values" cannot be read back | T8 spies on `Map.prototype.set` while a fresh copy of the module loads, and scans every key and value it sees. This requires the module to hold its entries in a `Map`; if the builder uses another structure the story should add an inspection export (for example `_entries()`), and T8 changes to read it. T6 and T7 prove the same through the interface (the key is not the token; a lookup with the token as the login finds nothing) |
| The abandoned read may still fill the rules cache a moment later | AC6 (story text) | Untestable-by-nature as written | The story says this may happen and the confirm path may use it; there is no criterion on it | No test. T33 asserts only that a late answer is ignored by the view |
| A second server's stale notice (up to 10 seconds) | none | Untestable-by-nature (single process) | The memory is in the server process | Documented in the story; no test |
| Real GitHub, real clock over 10 seconds, real two-request cost | AC6, AC7, NFR performance | External-dependency | Plain Node, no network | Reader doubles count requests (N1); one real-time test (T36) proves the page returns within 2000 milliseconds |
| The sentence for `reader-not-wired` and `provider-unsupported` through the real resolver | AC1 | None (covered) | Each is reached with its own set-up (`rowSetup`: no reader in production mode; a product with `repo_provider` `gitlab`) | T14 and T16 use the real resolver chain, as the merged tests do |
| "The default is 1700 (read from the module)" | AC6 | Story wording | The story names no export that holds the constant | T32 reads the delay handed to `deps.setTimer` when `deps.resolveTimeoutMs` is not given, without waiting. See "Story problems" |

### B2 note (CSS layout-dependent criteria)

hasDesignSystemTrack is true for this story. No criterion is layout-dependent: AC2 is a markup assertion (two paragraphs, one anchor with a visible text and an `href`), checked on the returned HTML text, and the page reuses the existing refusal page structure and the shared shell. So no Playwright spec and no RISK-ACCEPT entry is needed, and nothing is left as a "deferred" item. Design-token check step: run `node scripts/check-design-tokens.js` on `src/web-ui/modules/tenant-rules-view-memo.js` (T63, expected exit 0; the module has no styling) and, as a builder step recorded in the verification script (scenario 14), on `src/web-ui/routes/journey.js` and `src/web-ui/routes/gates.js` with `--base master` so only colours added by this story are judged. The story adds no colour: the refusal link uses the existing link styling and no new `<style>` rule. Structural and layout compliance is manual reviewer judgment against `artefacts/2026-09-18-design-system-adoption/reference/DESIGN.md`: the second paragraph holds one link, and the existing 768px behaviour of the shared shell is unchanged.

---

## Test Data Strategy

**Source:** Synthetic (rule file text, journeys, products and sessions built by each test), the in-memory `createFakeTestDb()`, a database pool double (the `makePool` shape of the merged tests, extended to answer the view's product list query and to compare product ids case-insensitively), reader doubles (`reader.setReadTenantRulesFile`, `reader.setCheckRepositoryReadable`), a resolver double (`deps.resolveTenantRules` for the view), timer spies and a hand-advanced memo clock.
**PCI/sensitivity in scope:** No
**Availability:** Available now once gac-s10b2b1 is built (this story's tests drive the view that story creates); the refusal and relay tests need only merged code
**Owner:** Self-contained

**Fixed values.** `PRODUCT_ID` `11111111-1111-4111-8111-111111111111` and `PRODUCT_ID_2` `22222222-2222-4222-8222-222222222222` (UUIDs); `PRODUCT_ID_UPPER` the first in upper case; non-UUID ids `not-a-uuid`, `p1` and the hostile `11111111-1111-4111-8111-11111111111"><script>x</script>`; tenants `tenant-a` and `tenant-b`; logins `alice` and `bob`; token canary `tok-TOKEN-CANARY` in every session; file text canary `FILE-TEXT-CANARY` in the malformed file; `REFRESH` ` Or press refresh on the gates view for this product.`; `LINK_TEXT` `Open the gates view for this product`.

**The eight classes and their set-up** (as `rowSetup` in the merged confirm test): `malformed` (reader returns `{ not json` with the canary), `repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file` (reader returns `{ outcome: 'unreadable', class }`), `reader-not-wired` (no reader, `NODE_ENV` `production`), `provider-unsupported` (product `repo_provider` `gitlab`), `lookup-failed` (the pool throws). The two classes: `tenant-mismatch` (session tenant `tenant-b`), `product-not-found` (the pool returns no product row).

**How the refusal and relay tests are wired.** As the merged tests: a temporary root with a passing discovery artefact; fresh `journey.js` and `journey-store.js` per test (deleted from `require.cache`); the real validator; `wireGateCheckResults(createFakeTestDb())`; the journey created with `tenantId` and `productId` set by `store.setJourneyFields`; the request built only with `journeyFixture({ session: { accessToken: 'tok-TOKEN-CANARY', login: 'alice', tenantId, csrfToken: 'c' }, headers: { accept }, params: { journeyId }, body: { _csrf: 'c' } })`. The relay is driven through `handlePostBoardAdvance` as in `tests/check-gac-s10b1c2-relay-wiring.js`; the board text through its `boardMessageFn` (the real board script's message function, read from `src/web-ui/views/kanban-view.js`).

**How the view tests are wired.** `routes/gates.js` is loaded fresh per test; `handleGetGates(req, res, pool, deps)` is called with `deps.resolveTenantRules` (a double that counts its calls and returns a state or never settles), `deps.resolveTimeoutMs`, `deps.setTimer`, `deps.clearTimer`, `deps.mayConfirm` as needed, and `tenant-rules-view-memo.js` has `reset()` and `setClock(fakeClock)` in `beforeEach` and `setClock(Date.now)`-equivalent restore in `finally`. The pool double answers the gac-s10b2b1 product list query (a product with a connected repository for `tenant-a`; a second product; a product with no repository; a product of `tenant-b`). The page is read from the response text.

**How the refresh tests are wired (AC8, AC8a).** `handlePostRulesRefresh` is driven with no double at the resolver: the real `refreshTenantRules` and the real resolver chain run, and the only doubles are the reader adapter (`reader.setReadTenantRulesFile` returning a valid file, an unreadable result or a throw) and the pool double. This is the "wired reader adapter" the story requires, so a handler that clears the memory but breaks the refresh read fails. Before each test `cache.resetRulesCache()` clears the 5 minute rules cache and the per-product refresh limit. The one test that needs a thrown error (T47) replaces `refreshTenantRules` on the `tenant-rules.js` export before `routes/gates.js` is required fresh (the route destructures it at load).

**Spies.** `Map.prototype.set` (T8 only, installed before a fresh `require` of the memo and restored in `finally`); `memo.get` (T39, to assert the order of calls); `process.on('unhandledRejection')` (T33).

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC1a, AC2, AC3 | The ten rows of `rowSetup`; a UUID product id, an upper-case one and three non-UUID ones | Synthetic | Token canary (asserted absent from every output) | `Accept: application/json` and `Accept: text/html` |
| AC4, AC4a, AC4b | The merged test files, `governance/check-list.json`, `journey.js` | Repository files | None | Read only; CRLF normalised to LF |
| AC5 | Relay answers for the ten rows; stub answers carrying odd `refreshUrl` values | Synthetic | Token canary | |
| AC6, AC7, AC7a | A resolver double that never settles, settles late, rejects, throws, or answers; timer spies; a fake memo clock | Synthetic | None | T36 alone uses the real timer |
| AC8, AC8a | Reader doubles (valid file, unreadable, throw), a pool with a repository, no repository and another organisation's product, a valid and an invalid CSRF token | Synthetic | Token canary | |
| AC9, AC9a | Tenants, products, logins; 501 generated keys; the token canary as a login | Synthetic | Token canary | |
| AC10 | Six resolver states: `file`, `no-file`, `no-repository`, `malformed`, `not-read-test-mode`, `no-product` | Synthetic | None | `no-product` cannot arise from the real view; it is injected through `deps.resolveTenantRules` |

### PCI / sensitivity constraints

None. No test records a real token or file text; the canaries are asserted absent from every message, page, relay body, log line and memory entry (T8, N2).

### Gaps

Listed in Coverage gaps above.

---

## Unit Tests

Each calls `src/web-ui/modules/tenant-rules-view-memo.js` directly, with `setClock` set to a fake clock and `reset()` in each test's set-up.

### T1: the six functions are exported and the module has no other required behaviour (B4)

- **Verifies:** the memory bullet ("exporting `get(tenantId, productId, login)`, `set(tenantId, productId, login, unreadableClass)`, `clear(tenantId, productId, login)`, `setClock(fn)`, `reset()` and `size()`")
- **Precondition:** A fresh `require` of the module
- **Expected result:** All six are functions; `size()` is 0; `get('t', 'p', 'l')` returns a value that means "nothing" (the same value on every miss: `null`)
- **Caught if broken:** A missing export, or a miss that returns something truthy

### T2: an entry is valid while its age is less than 10000 milliseconds (AC7a at the module)

- **Verifies:** AC7a ("valid while its age is less than 10000 milliseconds on the memo's clock")
- **Precondition:** Clock at 1000; `set('t', 'p', 'alice', 'timeout')`
- **Action:** Advance the clock to 10999, then 11000
- **Expected result:** At 10999 (age 9999) `get` returns the class `timeout`; at 11000 (age 10000) `get` returns nothing; at 1000 (age 0) it returns `timeout`
- **Caught if broken:** `<=` instead of `<`, or a limit in seconds read as milliseconds

### T3: two people, two products, two tenants are separate (AC9)

- **Verifies:** AC9 at the module; "memo key carries the tenant"
- **Precondition:** `set('tenant-a', 'p1', 'alice', 'timeout')`
- **Action:** `get` for `('tenant-a', 'p1', 'bob')`, `('tenant-a', 'p2', 'alice')`, `('tenant-b', 'p1', 'alice')`, and the original triple
- **Expected result:** The first three return nothing; the original returns `timeout`; `size()` is 1
- **Caught if broken:** A key built without the tenant, the product or the login

### T4: no two different triples collide, and the product id is lower-cased (B4)

- **Verifies:** the memory bullet ("joined so that no two different triples collide"; "product id lower-cased")
- **Precondition:** `set('a|b', 'c', 'x', 'timeout')` and `set('a', 'b|c', 'x', 'fetch-failed')`; also a triple using the characters `:`, `/`, a newline and a NUL character in each field in turn
- **Expected result:** Each triple reads back its own class; `size()` equals the number of distinct triples; `set('t', 'ABCDEF', 'l', 'timeout')` is read by `get('t', 'abcdef', 'l')` and by `get('t', 'ABCDEF', 'l')`, and `clear('t', 'AbCdEf', 'l')` removes it
- **Caught if broken:** A plain `tenant + product + login` join, or a delimiter that can occur in a value; a product id compared as typed

### T5: an empty login is never stored or read (B4)

- **Verifies:** the memory bullet ("an empty login is never stored or read")
- **Precondition:** `set('t', 'p', '', 'timeout')`; also with `undefined` and `null` as the login
- **Expected result:** `size()` stays 0; `get('t', 'p', '')` returns nothing, even after `set('t', 'p', 'alice', 'timeout')` has stored a real entry
- **Caught if broken:** Everyone with no login sharing one entry

### T6: `clear` removes one triple, `reset` all, `size` counts (B4)

- **Verifies:** the memory bullet interface
- **Precondition:** Three entries
- **Action:** `clear` for one triple, `clear` for a triple that is not held, then `reset()`
- **Expected result:** `size()` goes 3, 2, 2, 0; the other two entries still read; `clear` of a missing triple does not throw; after `reset()` every `get` returns nothing; a lookup that uses the token canary as the login finds nothing
- **Caught if broken:** A `clear` that removes everything, or a throw on a miss

### T7: at most 500 entries, the oldest by write time dropped first (AC9a)

- **Verifies:** AC9a ("501 distinct keys ... `size()` is 500, the first key written is gone")
- **Precondition:** The fake clock advances by 1 millisecond for each of 501 `set` calls with distinct logins `u0` to `u500`
- **Expected result:** `size()` is 500; `get` for `u0` returns nothing; `get` for `u1` and `u500` return their class; writing `u501` then drops `u1`. Also: re-writing an existing key does not grow `size()`
- **Caught if broken:** No cap, a cap of 501, the newest dropped, or the oldest chosen by key order rather than write time

### T8: stored keys and values hold only the class and a time, never the token or file text (AC9a)

- **Verifies:** AC9a ("the stored keys and values contain neither the token canary nor any file text"); "an entry holds only the class string and the time it was written"
- **Precondition:** `Map.prototype.set` spied on while a fresh copy of the module loads; the spy records every key and value (as text, through `JSON.stringify` with a fallback to `String`); then `set` is called with the login `alice` and the class `timeout`, and again with extra arguments carrying `tok-TOKEN-CANARY` and `FILE-TEXT-CANARY` as the fifth and sixth arguments and as the class value of a second call
- **Expected result:** The spy saw at least one `set`; no recorded key or value contains `tok-TOKEN-CANARY` or `FILE-TEXT-CANARY`; the value of the first call is exactly a class string plus a number (or an object with exactly those two fields); a class that is not one of the known class names is not stored with file text in it
- **Caught if broken:** The whole resolver result, the session or the token kept in the entry. See Coverage gaps: this test needs the module to hold its entries in a `Map`

### T9: the default clock is the real clock (B4)

- **Verifies:** the memory bullet ("the injectable clock defaults to `Date.now`")
- **Precondition:** A fresh `require` of the module; no `setClock` call
- **Action:** `set` then immediately `get`; then `setClock(() => Date.now() + 10001)` and `get`
- **Expected result:** The first `get` returns the class (no throw, no wired-adapter error); the second returns nothing. A call to `setClock` with a non-function does not break later calls (the clock stays as it was or returns to the default)
- **Caught if broken:** A stub default that throws (the stub-throws rule does not apply here: a real clock is the safe default, and the test asserts that), or a default fixed at module load

---

## Integration Tests

### T10 to T17: the eight refusals, one test per class, JSON (AC1)

One test each, titled `T<n> AC1 <class>: the message ends with the refresh sentence and the body carries refreshUrl`: T10 `repository-not-visible`, T11 `fetch-failed`, T12 `timeout`, T13 `not-a-file`, T14 `reader-not-wired`, T15 `provider-unsupported`, T16 `lookup-failed`, T17 `malformed`.

- **Verifies:** AC1
- **Precondition:** `rowSetup(<class>)`; a journey with `tenantId` `tenant-a` and `productId` `PRODUCT_ID`; `Accept: application/json`; the stage `discovery`
- **Action:** `handlePostGateConfirm`
- **Expected result:** The status is that class's status (502, 502, 504, 422, 503, 503, 503, 422 in this order, unchanged); `body.message` equals the exact expected text (the head, the class sentence, the tail, then the refresh sentence, with the malformed text `is malformed: not valid JSON.` form for T17), so it ends with the refresh sentence; `body.refreshUrl` equals `/gates?product=11111111-1111-4111-8111-111111111111`; `body.error` and `body.detail` are unchanged from the merged behaviour
- **Caught if broken:** The sentence missing for one class, in the wrong place (before the tail) or with different wording; `refreshUrl` missing or wrongly built

### T18: the body's key set for the eight (AC1)

- **Verifies:** AC1 and the merged key set assertion (T9 to T18 of the confirm refusal test) as changed
- **Precondition:** As T10, looping over the eight classes
- **Expected result:** `Object.keys(body).sort()` equals `['detail', 'error', 'message', 'refreshUrl']` for every one; `refreshUrl` is a string
- **Caught if broken:** An extra key (for example the product id) or a missing one

### T19: a product id that is not a UUID gets no sentence and no link field (AC1a)

- **Verifies:** AC1a
- **Precondition:** For each of the eight classes where the journey's product id can differ (the resolver is a double returning the class, so the set-up does not depend on the pool): journey `productId` set in turn to `not-a-uuid`, `p1`, the empty string, and a UUID with a wrong length
- **Expected result:** The message equals the old text exactly (head, class sentence, tail; no refresh sentence anywhere, no word `refresh`); the body's keys are `['detail', 'error', 'message']`; no `refreshUrl`
- **Caught if broken:** The check on the product id missing, or too loose (for example only a length test)

### T20: an upper-case UUID is used lower-cased (AC1)

- **Verifies:** the refusal link bullet ("the one `gates.js` uses for the refresh route, lower-cased")
- **Precondition:** Journey `productId` `PRODUCT_ID_UPPER`; the class `timeout` through a resolver double
- **Expected result:** `body.refreshUrl` equals `/gates?product=11111111-1111-4111-8111-111111111111` (lower case) and the browser page's `href` is the same
- **Caught if broken:** The id used as typed, or the refresh route not recognising the id

### T21: the browser page, eight classes (AC2)

- **Verifies:** AC2
- **Precondition:** As T10 to T17 looped over the eight, with `Accept: text/html`; the response text is read; the first `<p>` after the `<h1>` and the `<p>` that follows it are taken
- **Expected result:** The first paragraph, once its entities are decoded, contains the whole expected message contiguously, including its final sentence; the second paragraph holds exactly one anchor; its visible text is exactly `Open the gates view for this product`; its `href` is exactly `/gates?product=11111111-1111-4111-8111-111111111111`; the existing back link is still present; the status is the class's status and the content type is HTML
- **Caught if broken:** The message split across paragraphs, the link inside the first paragraph, two links, or a different visible text

### T22: the two classes have no link and no refresh (AC2, AC3)

- **Verifies:** AC2 and AC3 on the page
- **Precondition:** `tenant-mismatch` and `product-not-found`, `Accept: text/html`
- **Expected result:** The page holds no anchor with an `href` starting `/gates`, does not contain the visible text `Open the gates view for this product`, and contains no `refresh` (case-insensitive); the first paragraph still holds the whole old message
- **Caught if broken:** The link written for every class

### T23: the link is written from the validated address only, and escaped (AC1a, AC2, MC-SEC-01)

- **Verifies:** MC-SEC-01 and AC1a on the page
- **Precondition:** Journey `productId` set to the hostile `11111111-1111-4111-8111-11111111111"><script>x</script>` and to `not-a-uuid`; class `timeout`; `Accept: text/html`; also a valid UUID that the session's own request tries to override through a query string and a body field carrying a different product
- **Expected result:** For the two hostile ids: no anchor to `/gates`, no `<script>x</script>`, no raw quote from the id in any attribute; for the valid UUID: the `href` is exactly the validated address and ignores the query string and the body field; the token canary is absent
- **Caught if broken:** A link built from a request value, an unescaped attribute

### T24: the two classes, JSON (AC3)

- **Verifies:** AC3
- **Precondition:** `tenant-mismatch` and `product-not-found`, `Accept: application/json`, journey with a UUID product
- **Expected result:** `body.message` equals the old text exactly; it does not contain `refresh`; the keys are `['detail', 'error', 'message']`; no `refreshUrl`; the statuses are 404 and 503 as before
- **Caught if broken:** The sentence appended in a loop that forgets the two

### T25: the stories route produces the same refusal (AC1)

- **Verifies:** AC1 on the second caller of `_readRulesForJourney`
- **Precondition:** The stories route (`handlePostStories`, stage `definition`, as the merged T49 to T51), classes `malformed`, `repository-not-visible` and `tenant-mismatch`
- **Expected result:** The first two have the refresh sentence and `refreshUrl`; the third has neither; review is not started in any case (as in the merged test)
- **Caught if broken:** The sentence added in the confirm handler only

### T26: a journey with no product has no refusal of these classes (story architecture bullet)

- **Verifies:** "A journey with no product has no refusal of these classes"
- **Precondition:** Journey with no `productId`; the reader double returns an unreadable result (as the merged T56)
- **Expected result:** No refusal, no `refreshUrl` anywhere in the response, the reader is never called, the state recorded is `no-product`
- **Caught if broken:** A refusal with a link to `/gates?product=null`

### T27: the board relay carries `refreshUrl` for the eight (AC5)

- **Verifies:** AC5
- **Precondition:** The relay harness of the merged relay test; the eight classes (the five of that harness plus `fetch-failed`, `reader-not-wired` and `provider-unsupported` through `rowSetup`)
- **Action:** `handlePostBoardAdvance`
- **Expected result:** The relayed body has `refreshUrl` equal to `/gates?product=<PRODUCT_ID>`; `reason` and `message` both equal the expected message ending with the refresh sentence; `error` and `detail` as before; the status as before
- **Caught if broken:** The relay's rebuilt body dropping `refreshUrl`

### T28: the board relay carries no `refreshUrl` for the two (AC5)

- **Verifies:** AC5
- **Precondition:** `tenant-mismatch` and `product-not-found` through the relay
- **Expected result:** The relayed body has no `refreshUrl` key and `reason` has no refresh sentence
- **Caught if broken:** The field always added

### T29: only an address that starts `/gates?product=` is carried (AC5)

- **Verifies:** the board bullet ("carries `refreshUrl: _ruleBody.refreshUrl` only when that is a string that starts with `/gates?product=`")
- **Precondition:** `h.journey.handlePostGateConfirm` replaced by a stub answering 502 `rule-file-unreadable` with a message, a `detail`, and in turn `refreshUrl` equal to `/gates?product=abc`, `https://elsewhere.example/gates?product=abc`, `//elsewhere.example`, `javascript:void(0)`, the number `7`, an object, and no field
- **Expected result:** Only the first value is carried (unchanged); in every other case the relayed body has no `refreshUrl` key and is otherwise the same
- **Caught if broken:** A pass-through of anything the confirm handler sends

### T30: the board shows the sentence as text and no link (AC5)

- **Verifies:** AC5 ("the sentence reaches the board as text") and the board bullet ("no link is added on the board")
- **Precondition:** The board's message function (`boardMessageFn`) applied to the relayed body of each of the eight classes; and the text of `src/web-ui/views/kanban-view.js` (CRLF normalised)
- **Expected result:** The function returns exactly the expected message including the refresh sentence, as plain text (no `<a`, no `href`, no `refreshUrl` in its output); the board view's source holds no new anchor built from `refreshUrl`
- **Caught if broken:** A link or markup added to the board

### T31: a reader that never answers does not hold the page (AC6)

- **Verifies:** AC6
- **Precondition:** `deps.resolveTenantRules` returns a promise that never settles; `deps.resolveTimeoutMs` 50; `deps.setTimer` and `deps.clearTimer` are spies that wrap the real `setTimeout` and `clearTimeout` and record every handle
- **Action:** `handleGetGates` for a product with a connected repository
- **Expected result:** The call returns; the status is 200 and the page is complete (ends with the closing shell tags); it shows the `Could not read` notice with the `timeout` sentence taken from the shared wording constants (not a copy); the number of timers started equals the number cleared and every started handle appears in the cleared list; no timer is left running after the call
- **Caught if broken:** No race, a timer never cleared, a class other than `timeout`

### T32: the default delay is 1700 and a prompt answer clears the timer (AC6)

- **Verifies:** AC6 ("the default is 1700"; "the timer is cleared when the resolver answers")
- **Precondition:** `deps.resolveTimeoutMs` not given; `deps.setTimer` a spy that records its delay and returns a handle object without ever firing; `deps.clearTimer` a spy; the resolver double answers at once with `no-file`
- **Expected result:** `setTimer` was called once with a delay of exactly 1700; `clearTimer` was called once with the handle `setTimer` returned; the page shows the `No rule file` notice; the call did not wait 1.7 seconds. A second run with `deps.resolveTimeoutMs` 123 shows the delay 123
- **Caught if broken:** A different default, a timer left running (which would also keep a server process alive), or a hard-coded delay that ignores the seam

### T33: a result that arrives after the race is lost is ignored and never throws (AC6)

- **Verifies:** AC6 ("a result that arrives after the race is lost is ignored and never throws")
- **Precondition:** `process.on('unhandledRejection')` listener installed; `resolveTimeoutMs` 20; three resolver doubles tried in turn, each settling 60 milliseconds after the race is lost: one resolving with `file`, one resolving with `unreadable` class `fetch-failed`, one rejecting with an error
- **Expected result:** The page shown is the `Could not read` notice with the `timeout` sentence in all three cases; after waiting 100 milliseconds no unhandled rejection was seen, no exception reached the test, and the memory entry for that person and product still says `timeout`
- **Caught if broken:** A late rejection with no handler, or a late answer that overwrites the stored class

### T34: a lost race is shown and stored as `timeout`, and a reload does not read again (AC6, AC7)

- **Verifies:** AC6 ("a lost race is shown and stored as class `timeout`") and AC7
- **Precondition:** As T31 with a resolver double that counts calls; memo clock fixed
- **Action:** Open the view, then open it again
- **Expected result:** The resolver was called once in total; the second page also shows the `Could not read` notice with the `timeout` sentence; `memo.get('tenant-a', PRODUCT_ID, 'alice')` returns `timeout`
- **Caught if broken:** A lost race that is not stored, so each reload makes a new request and waits again

### T35: a resolver that throws is shown as `lookup-failed` and stored (AC6)

- **Verifies:** AC6 ("a resolver that throws, shown as `lookup-failed`" and stored)
- **Precondition:** `deps.resolveTenantRules` throws synchronously in one run and returns a rejected promise in another
- **Expected result:** In both runs the page is 200 with the `Could not read` notice and the `lookup-failed` sentence; a second open within 10 seconds does not call the resolver again; the timer started for the race is cleared
- **Caught if broken:** An error page, or a throw not stored

### T36: TIMING, the real default completes within 2000 milliseconds (AC6)

- **Verifies:** AC6 ("one timing test with the real default asserts completion within 2000 milliseconds")
- **Precondition:** No `deps.resolveTimeoutMs`, `deps.setTimer` or `deps.clearTimer`; the real timers; a resolver double that never settles; the memo cleared. This is the only test that waits for the real default (about 1.7 seconds) and is marked `TIMING` in its title
- **Action:** Time `handleGetGates` with `Date.now()`
- **Expected result:** The call returns after at least 1650 and less than 2000 milliseconds; the page shows the `timeout` sentence
- **Caught if broken:** A limit longer than 2000, or no limit

### T37: the second open within 10 seconds makes no new request (AC7)

- **Verifies:** AC7
- **Precondition:** The resolver double returns `unreadable` class `fetch-failed` and counts calls; memo clock at 0
- **Action:** Open the view, advance the clock to 9999, open it again
- **Expected result:** The resolver was called once in total; both pages show the `Could not read` notice with the `fetch-failed` sentence; the second page is complete
- **Caught if broken:** The memory not read, or read with a different key

### T38: after 10 seconds the view reads again (AC7a)

- **Verifies:** AC7a
- **Precondition:** As T37
- **Action:** Open the view, advance the memo clock to exactly 10000, open it again; then advance a further 10000 and open once more
- **Expected result:** The resolver was called twice after the second open and three times after the third; a resolver now answering `file` on the second call shows no `Could not read` notice and leaves nothing in the memory (`size()` 0)
- **Caught if broken:** An entry that never expires, or one that expires at 10001

### T39: the memory is read after the product is validated and before the resolver (AC7)

- **Verifies:** the live read bullet ("the memo is read after the product has been validated and found to have a connected repository and before the resolver is called")
- **Precondition:** `memo.get` spied on and the resolver double recording the order; an entry for the person and product already written (`timeout`)
- **Action:** Open the view for: a product with a connected repository (a hit); a product with no repository; a product of another organisation; an id not in the person's list
- **Expected result:** For the hit: `memo.get` called once, the resolver never called, the page shows the `Could not read` notice for `timeout`. For the other three: `memo.get` is not called before the validation fails, the resolver is not called, and no stored entry changes
- **Caught if broken:** The memory consulted for a product the person cannot see, or after the resolver call

### T40: two people and two products through the view (AC9)

- **Verifies:** AC9 through the real view
- **Precondition:** Resolver double returns `unreadable` for every call and counts calls; alice opens product 1; then bob (same tenant) opens product 1; then alice opens product 2; then a person of `tenant-b` with the same login `alice` opens their own product with the same id value where the double allows
- **Expected result:** Each of these opens calls the resolver (four calls in total); alice opening product 1 again calls it no more (still four)
- **Caught if broken:** A key missing the login (bob served alice's notice), the product, or the tenant

### T41: an empty login is never remembered by the view (B4)

- **Verifies:** the memory bullet ("an empty login is never stored or read") through the view
- **Precondition:** Session with `login` empty (and again with no `login` field); the resolver double returns `unreadable` and counts calls
- **Expected result:** Two opens call the resolver twice; `memo.size()` is 0
- **Caught if broken:** All login-less people sharing one entry

### T42: nothing but `unreadable` is memoised (AC10)

- **Verifies:** AC10
- **Precondition:** One row per state: `file` (settings), `no-file`, `no-repository`, `malformed` (with a reason), `not-read-test-mode`, `no-product` (injected through `deps.resolveTenantRules`); the memory reset before each row
- **Action:** Open the view twice within 10 seconds for each row
- **Expected result:** For every row the resolver is called twice and `memo.size()` is 0 after each open; the failing row name is part of the assertion message
- **Caught if broken:** A memory that stores every state, or one that stores `malformed` because it looks like a failure

### T43: a refresh that reads the file clears the memory, through the wired reader adapter (AC8)

- **Verifies:** AC8
- **Precondition:** The real resolver (no `deps.resolveTenantRules`); the reader double returns `{ outcome: 'unreadable', class: 'fetch-failed' }`; the pool double has the product with a connected repository; the memory reset
- **Action:** Open the view (the memory is written: `size()` 1 and `get` returns `fetch-failed`); switch the reader double to return a valid rule file; `handlePostRulesRefresh` with a valid session, a valid CSRF token and the form field `product` equal to `PRODUCT_ID`; then open the view
- **Expected result:** The refresh redirects 303 to `/gates?product=<id>&refresh=ok`; the memory entry is gone before the view is read; the next page shows no `Could not read` notice; the reader double was called by the refresh (the file really was read, so a handler that only cleared the memory without a refresh would also show no notice and this assertion catches it)
- **Caught if broken:** A refresh that does not clear, or a clear that is not reached for the `ok` outcome

### T44: an upper-case form value clears the entry written for the lower-case id (AC8)

- **Verifies:** AC8 ("the refresh form value in upper case")
- **Precondition:** The view has written the entry for the lower-case id (as T43); the pool double compares product ids case-insensitively
- **Action:** `handlePostRulesRefresh` with `product` equal to `PRODUCT_ID_UPPER`
- **Expected result:** `memo.get('tenant-a', PRODUCT_ID, 'alice')` returns nothing afterwards and `size()` is 0
- **Caught if broken:** The clear using the raw form value as the key

### T45: `too-soon` clears the memory (AC8a)

- **Verifies:** AC8a
- **Precondition:** A first refresh succeeds (so the 30 second limit applies); the memory is then set again by hand (`memo.set`) for the person and product
- **Action:** A second `handlePostRulesRefresh` at once
- **Expected result:** The redirect says `refresh=too-soon`; the memory entry is gone before the view reads
- **Caught if broken:** Clearing only on `ok`

### T46: `failed` clears the memory (AC8a)

- **Verifies:** AC8a
- **Precondition:** An entry in the memory; the reader double returns `{ outcome: 'unreadable', class: 'timeout' }`
- **Action:** `handlePostRulesRefresh`
- **Expected result:** The redirect says `refresh=failed&class=timeout`; the memory entry is gone; the view that follows reads again (the resolver, here the real one, is called) and shows the current state
- **Caught if broken:** Clearing only when the file was read

### T47: a thrown error clears the memory (AC8a)

- **Verifies:** AC8a ("`failed` including a thrown error")
- **Precondition:** `refreshTenantRules` on the `tenant-rules.js` export replaced by a function that throws, before `routes/gates.js` is loaded fresh; an entry in the memory
- **Action:** `handlePostRulesRefresh`
- **Expected result:** The redirect says `refresh=failed&class=fetch-failed` (the merged behaviour); the memory entry is gone
- **Caught if broken:** The clear placed after the call and skipped when the call throws

### T48: `no-repository` clears the memory (AC8a)

- **Verifies:** AC8a
- **Precondition:** An entry in the memory; the product now has no repository set in the pool double
- **Action:** `handlePostRulesRefresh`
- **Expected result:** The redirect says `refresh=no-repository`; the memory entry is gone
- **Caught if broken:** One outcome forgotten

### T49: no session clears nothing (AC8a)

- **Verifies:** AC8a ("302 (no session) ... clear nothing")
- **Precondition:** An entry in the memory; a request with no `session.accessToken`
- **Expected result:** The response is 302 to `/auth/github`; the entry is still there (`get` returns its class); the reader double was not called
- **Caught if broken:** A clear placed before the session test

### T50: a refused CSRF token clears nothing (AC8a)

- **Verifies:** AC8a
- **Precondition:** An entry in the memory; the form `_csrf` value wrong
- **Expected result:** The CSRF refusal is returned (the merged status); the entry is still there; the reader double was not called
- **Caught if broken:** A clear placed before the CSRF guard

### T51: a product id that is not a UUID clears nothing (AC8a)

- **Verifies:** AC8a (first 404 case)
- **Precondition:** An entry in the memory; `product` equal to `not-a-uuid`, to the empty string, and absent
- **Expected result:** 404 `Not found` each time; the entry is still there; the reader double was not called
- **Caught if broken:** A clear for a value that is not a validated id

### T52: a product of another organisation clears nothing (AC8a)

- **Verifies:** AC8a (second 404 case: `not-found`)
- **Precondition:** An entry in the memory for this person's own product; `product` equal to a UUID of a product that belongs to `tenant-b` (the pool double returns no row for the session's tenant)
- **Expected result:** 404 `Not found`, the same answer as for a missing product; the entry for the person's own product is still there; no entry for the other product was created or removed
- **Caught if broken:** A clear on `not-found`, which would let a person probe another organisation's products by timing or by the memory's side effect

### T53: the clear comes before the redirect, and only for this person and product (AC8, AC9)

- **Verifies:** AC8 ("before it redirects, so the view that follows reads fresh") and AC9
- **Precondition:** Entries for alice and product 1, bob and product 1, alice and product 2; `res.writeHead` wrapped to record `memo.size()` and the three `get` results at the moment it is called
- **Action:** Alice refreshes product 1
- **Expected result:** At the moment the redirect is written, alice's entry for product 1 is already gone and the other two are still there; afterwards `size()` is 2
- **Caught if broken:** A clear after the redirect, or a clear of every entry for the product or the person

---

## Hygiene and regression tests (Category F and merged files)

These are the final eleven numbered tests. T54 to T61 read or run files that exist today; T54 to T58 and T60 fail until the builder makes the changes listed in "Merged tests that change". T59 and T61 are guards that pass today. All reads normalise CRLF to LF.

| Test | Kind | What it does |
|------|------|--------------|
| T54 | Hygiene (listed contract change) | Reads `tests/check-gac-s10b1c1-confirm-refusal.js` as LF text and asserts the listed changes were made: the `expectedMessage` helper text contains the refresh sentence; the key set assertion near the T9 to T18 test contains `'refreshUrl'` and still contains the three-key form for the two classes; the old line `assert.ok(!/refresh/i.test(r.text), row)` is no longer applied to all ten rows (it is guarded by a membership test of the two classes); a test named `T46` exists and mentions both the eight and the two. Does not assert the file's pass or fail (T56 does) |
| T55 | Hygiene (listed contract change) | Reads `tests/check-gac-s10b1c2-relay-wiring.js` as LF text and asserts: its `expectedMessage` helper contains the refresh sentence; the I4 to I8 loop asserts `refreshUrl`; the lines of `assertTitledPage` and U1 still call `expectedMessage` unchanged |
| T56 | Regression | Runs `node tests/check-gac-s10b1c1-confirm-refusal.js` as a child process; expects exit code 0 (this runs T9 to T18, T36 to T46 and T49 to T51 in their changed form) |
| T57 | Regression | Runs `node tests/check-gac-s10b1c2-relay-wiring.js` as a child process; expects exit code 0 (I4 to I8, I11, I12, U1) |
| T58 | Regression (unchanged file) | Runs `node tests/check-gac-s10c2-web-modes.js`; expects exit code 0; reads its text and asserts it holds neither the refresh sentence nor `refreshUrl` (AC4a: it is not edited) |
| T59 | Hygiene (regression guard) | Runs `node scripts/check-gate-list.js`; expects exit code 0 and the last line `OK` (AC4b) |
| T60 | Hygiene | Reads `governance/check-list.json`; for every entry citing `src/web-ui/routes/journey.js` confirms the line at the cited number of the real file (CRLF normalised to LF) contains the cited text; at least 14 such entries remain |
| T61 | Hygiene (control) | Inserts one line near the top of the real `journey.js` text in memory and applies T60's check; expects at least one entry to fail, so the check can fail |
| T62 | Hygiene (Category F) | Runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2b2-refresh-link-and-memo.js`; expects exit code 0. The new file requires `journey.js`, so every request is built with `journeyFixture` and no hand-rolled `mockReq` appears |
| T63 | Hygiene (design token check) | Runs `node scripts/check-design-tokens.js src/web-ui/modules/tenant-rules-view-memo.js`; expects exit code 0 (the module holds no colour). The corresponding runs on `journey.js` and `gates.js` with `--base master` are in the verification script (scenario 14), because those files may already hold colours that predate this story |
| T64 | Hygiene | Reads `src/web-ui/routes/journey.js` and `src/web-ui/routes/gates.js` and `src/web-ui/modules/rule-file-wording.js` (CRLF normalised to LF): the refresh sentence literal appears in exactly one of them (the wording module, the touchpoint named in the story) and the other two require that module and hold no copy of it; the memo module is required by `gates.js` and not by `journey.js`; none of the files this story edits (`journey.js`, `gates.js`, `products.js`, the memo module and the wording module), ignoring comment lines, reads `req.session.token` (the canonical field is `accessToken`; two existing comment lines elsewhere in `src/web-ui` mention it and are not scanned) |

- **Verifies:** AC4, AC4a, AC4b and the rules outside the ACs
- **Caught if broken:** A changed merged file left at its old expectation, an edited web-modes file, a cited line in `check-list.json` moved and not updated, a hand-rolled request in the new test file, a second copy of the refresh sentence

---

## NFR Tests

### N1: the cost of an unreadable product is bounded

- **NFR addressed:** Performance ("up to two requests inside the 1500 millisecond deadline, at most once per 10 seconds per person and product; the page is complete within 2000 milliseconds")
- **Measurement method:** The real resolver with a reader double that counts requests and answers `unreadable`; open the view five times within 10 seconds on the memo's fake clock, then once after 10 seconds. Count reader calls (the file read and the root listing together)
- **Pass threshold:** At most 2 reader calls over the first five opens; at most 2 more after the clock passes 10 seconds. The completion time of a never-answering reader is asserted in T36
- **Tool:** Node assert on the reader double's call list

### N2: no token and no file text in the memory, the message, the page or the relay body; the tenant is in the key

- **NFR addressed:** Security
- **Measurement method:** Run the eight refusals (JSON, page, relay) and the view and refresh tests with the token canary `tok-TOKEN-CANARY` in the session and `FILE-TEXT-CANARY` in the malformed file; scan every response body, every log line and every `Map.prototype.set` entry the memory made (as T8). Re-run T3 and T40 with the same login in two tenants
- **Pass threshold:** Neither canary appears anywhere; the link target in every page and body is `/gates?product=` followed by a lower-case UUID and nothing else; the two tenants never share an entry
- **Tool:** Node assert

### N3: the refusal page link is reachable and named

- **NFR addressed:** Accessibility ("the refusal page link has visible text and is keyboard reachable")
- **Measurement method:** On the refusal page for each of the eight classes, read the anchor's markup
- **Pass threshold:** The anchor is a plain `<a>` element with an `href` and the visible text `Open the gates view for this product`; it has no `tabindex` of -1, no `aria-hidden`, no `onclick` and is not inside a `display:none` rule; it sits in the document after the first paragraph and before the back link so the reading order is message, link, back link. A real keyboard walk is in the verification script (scenario 13)
- **Tool:** Node assert on the markup text

Audit: not applicable (the story records no new event), so no test.

---

## Out of Scope for This Test Plan

- The view, its notices, the selector and the refresh control (gac-s10b2b1; its own test file `tests/check-gac-s10b2b1-gates-view-notices.js`).
- The labels for rows recorded before rule files existed or with no product (gac-s20); the settings display and the CI note (gac-s10c4a, gac-s10c4b).
- A clickable link on the board; changing the 30 second refresh limit or the 5 minute cache.
- Rows recorded by the confirm (gac-s10b2a).

---

## Criteria that need a story edit

No criterion is untestable. Story problems for the reviewer and for definition of ready:

1. **AC4a and the "not for the two" half of the relay assertion.** The story says the relay tests in `tests/check-gac-s10b1c2-relay-wiring.js` gain an assertion that `refreshUrl` is carried for the eight classes "and not for the two". That file's harness (`ROWS`, five rows) has only classes from the eight, so "not for the two" cannot be added to I4 to I8 without a new harness row. This plan covers it in the new file (T28). Suggested edit: say the "not for the two" assertion lives in the new test file.
2. **U1 of the relay file is changed by the helper but not listed.** The test `U1 AC4 the board script shows the reason text for all five messages` (line 320 to 325) calls `expectedMessage`. It still passes. Suggested edit: add it to the listed merged tests so the list is complete.
3. **AC6 "the default is 1700 (read from the module, not waited for)".** No export is named. T32 reads the delay given to `deps.setTimer`. Suggested edit: either name the export (for example `RESOLVE_TIMEOUT_MS` in `routes/gates.js`) or say the default is observed through `deps.setTimer`.
4. **AC6 "every timer started has been cleared" when the timer fires.** When the race is lost the timer has already fired; the story does not say whether the code still calls `clearTimer` on a fired handle. T31 requires that every started handle is passed to `clearTimer`, which is harmless for a real timer. Suggested edit: say so.
5. **AC9a "stored keys and values" cannot be read through the interface** (Coverage gaps). Suggested edit: add an inspection export, or state that entries are held in a `Map`.
6. **AC1a "a journey whose product id is not a UUID"** cannot be reached with the real resolver (the product lookup would answer `product-not-found`, a class the story excludes). T19 therefore uses a resolver double for the unreadable class. If the owner wants it through the real chain too, the story should say which class results.
7. **T46 title.** The merged test is named `no refusal mentions refresh`, which becomes untrue. The story says "reversed"; T54 asserts the renamed test exists. Suggested edit: give the new name in the story.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Cited lines in `check-list.json` | The edits move lines in `journey.js` | T59 to T61 |
| Two merged test files change | A wrong or partial edit would silently weaken them | T54 and T55 read the text; T56 and T57 run them |
| Hand-rolled requests | `journey.js` tests must use the shared fixture | T62 |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file normalises CRLF to LF first (T54, T55, T58, T60, T61, T64, T30) |
| Memory entries not observable | The interface lists no entries | T8 spy on `Map.prototype.set`; Coverage gaps |
| Timer tests that wait for real time | They slow the suite and flake under load | Every limit goes through a seam; T36 is the one marked `TIMING` test (about 1.7 seconds); the late-answer test (T33) waits 100 milliseconds only |
| Two or more servers | A refresh clears only one server's entry | Documented in the story; no test |
