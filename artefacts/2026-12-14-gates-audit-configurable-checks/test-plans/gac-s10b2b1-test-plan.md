## Test Plan: Show the read state of the organisation's rule file on the gates view, with a product selector and a refresh control

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10b2b1.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 7 (`review/gac-s10b2b1-review-7.md`; 0 HIGH). Its seven MEDIUM findings (7-M1 to 7-M7) were applied to the story. The sibling story gac-s10b2b2 (the refusal link and the live read time limit) is released with this one, and its assertions on the five existing tests are not part of this plan.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), UUID (universally unique identifier, the form of a product id), CSRF (cross-site request forgery) token, SQL (structured query language), HTTP (hypertext transfer protocol), HTML (hypertext markup language), CSS (cascading style sheets), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package), 768px (the narrow screen width at which `DESIGN.md` requires a layout change). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. **Proposed test file (one file for the story):** `tests/check-gac-s10b2b1-gates-view-notices.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s2-gates-view.js`, whose `fakePool` and response-capture helpers the builder reuses, and `tests/check-gac-s10c2-web-modes.js`, whose `norm` helper and reader doubles the builder reuses). The file calls `handleGetGates` from `src/web-ui/routes/gates.js` directly with a captured response, a request built with `journeyFixture` from `tests/helpers/journey-fixture.js` (the shared request builder), and the injectable seams `deps.resolveTenantRules` and `deps.mayConfirm`. Tests that read committed files (`governance/check-list.json`, `src/web-ui/routes/journey.js`, `src/web-ui/routes/gates.js`, `src/web-ui/modules/gates-rule-notices.js`, `src/web-ui/modules/rule-file-wording.js`, `src/web-ui/server.js`) normalise CRLF to LF before comparing, so Windows checkouts pass (the same `norm` helper `tests/check-gac-s10c2-web-modes.js` uses). The file reads `journey.js` as text and does not require it; if the builder does require it, every request is already built with `journeyFixture` and test T44 still passes (Category F, hygiene). No Playwright spec: no criterion needs a browser (see the layout statement below).

**Design system and layout statement (`hasDesignSystemTrack: true`; CLAUDE.md B2):** the story changes UI in `src/web-ui/`, so DoR runs the hard block `H-DESIGN` and test T45 runs `node scripts/check-design-tokens.js` on each changed file (`src/web-ui/routes/gates.js`, `src/web-ui/modules/gates-rule-notices.js`, and `src/web-ui/modules/rule-file-wording.js`, which holds no CSS and must pass trivially). No criterion is CSS-layout-dependent: every AC is a markup or text assertion (a state word, a role, a link, a form field, a sentence), so none needs a visual regression test or a RISK-ACCEPT entry. The structural check of the selector and the notice block against `DESIGN.md`'s mandatory 768px rule is not automated: it is the platform owner's manual review at DoR, and the verification script carries a step for it (scenario 12).

**Proposed fixture files:** none committed. Everything is built in memory (the resolver doubles, the fake database through `createFakeTestDb()`, the recording pool double) or written at run time into a temporary folder. The test does not write into `tests/` or `tests/fixtures/`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Unreadable state, each of nine classes: `Could not read` notice with exactly that class's sentence from the shared constants | 1 (T1) | 2 (T9, T10) | - | - | - | Low |
| AC2 | State `no-repository`: `No repository:` notice linking to `/products/<id>` | - | 1 (T11) | - | - | - | Low |
| AC3 | State `no-file`: `No rule file:` notice | - | 1 (T12) | - | - | - | Low |
| AC4 | State `malformed` with reason `the file holds a duplicate key`: `Malformed:` notice with that reason and the malformed sentence | - | 2 (T13, T14) | - | - | - | Low |
| AC5 | Unreadable state: notice and outcome markup lacks both other state words and any `platform ... apply` sentence; one whole-page assertion covers the two state words only | - | 1 (T15) | - | - | - | Low |
| AC6 | Each of the four notices is a `role="alert"` block beginning with its state word | - | 1 (T16) | - | - | - | Low |
| AC7 | Refresh control: keyboard reachable button in a form posting to `/gates/rules/refresh` with product id and `_csrf`; absent for a viewer and for an unresolvable role; one test with real role resolution | 2 (T6, T7) | 3 (T17, T18, T19) | - | - | - | Low |
| AC8 | `refresh=too-soon` shows "Refreshed less than 30 seconds ago." | - | 1 (T20) | - | - | - | Low |
| AC9 | `refresh=failed&class=timeout` shows "Could not refresh (timeout); the earlier copy is still in use." | - | 1 (T21) | - | - | - | Low |
| AC10 | `refresh=ok` shows "Refreshed."; `refresh=no-repository` shows the `No repository:` notice (once, directly above the state notice) | - | 2 (T22, T23) | - | - | - | Low |
| AC11 | `class=<script>`, unknown `refresh` and `refresh=failed` with no class: fixed wording only, nothing echoed; a class with another `refresh` is ignored | - | 3 (T24, T25, T26) | - | - | - | Low |
| AC12 | `product` not a UUID, or a UUID not of the person's tenant: 404 and no resolver call | - | 1 (T27) | - | - | - | Low |
| AC12a | No parameter, tenant with products: first product by name with a connected repository, with a selector of links for the others | - | 2 (T28, T29) | - | - | Selector layout is the manual 768px review | Low |
| AC12b | No product with a connected repository (or no products): `No repository:` notice linking to `/products`, no resolver call | - | 1 (T30) | - | - | - | Low |
| AC12c | `?product=<id>` of a tenant product with no repository: `No repository:` notice linking to `/products/<id>`, no resolver call | - | 1 (T31) | - | - | - | Low |
| AC13 | Markup in a reason, a product name and a class double is escaped; no token in the page | - | 1 (T33) | - | - | - | Low |
| AC14 | The wording module is the one source; `journey.js` and the view require it; no sentence literal elsewhere; stale comment rewritten; the five existing tests still pass unchanged; the check list stays true | 5 (T1 to T5) | - | - | - | Regression guards T40 to T43 | Low |
| AC15 | A resolver that throws, an unknown class, an unknown state: 200 with `Could not read` for `lookup-failed` and `fetch-failed` | - | 1 (T34) | - | - | - | Low |
| Rules outside the ACs | The seven resolver states (T35), the resolver call arguments and the viewer's own token (T32), no pool (T36), the real resolver path (T37), the fake database branch (T38), the form matches the existing route (T39), the new CSS uses tokens only (T8) | 1 (T8) | 6 (T32, T35, T36, T37, T38, T39) | - | - | The real GitHub read is covered in earlier stories | Low |
| NFR | Performance (no 50 ms claim on a cold record), security (escaping, no token, tenant scope), accessibility (roles, keyboard button), audit (no write) | - | - | - | - | Five NFR tests N1 to N5 | Low |

Test counts by kind: 8 unit (T1 to T8: the wording module, `mayConfirm`, the notices module text and CSS, called or read directly), 31 integration (T9 to T39: the real `handleGetGates` with the resolver and role seams, the fake database and recording pool, the real resolver in T37), 6 hygiene or regression checks (T40 to T45), 5 NFR tests (N1 to N5), 0 end-to-end. T1 to T45 are the numbered tests (8 + 31 + 6 = 45).

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | A class sentence retyped in the view and drifting from the refusal | T3 finds a sentence literal outside the wording module; T9 compares each class with the constants |
| AC1 | The nine classes share one generic sentence, or `product-not-found` or `tenant-mismatch` falls through to `fetch-failed` | T9 asserts each of the nine rows shows its own sentence and no other class's sentence |
| AC1 | The class sentence missing the tail "Moving on from a checked stage is refused for this product until it can be read." | T10 asserts the whole fixed text |
| AC2 | Link to `/products` instead of `/products/<id>` | T11 asserts the exact href |
| AC3 | `no-file` shown with the wording of `no-repository` | T12 asserts the state word and the absence of the other |
| AC4 | The reason dropped, or the malformed sentence missing, or the reason shown unescaped | T13, T14, T33 |
| AC5 | The state words shown together on one page for any state, or the `platform ... apply` sentence reused in the unreadable notice | T15 |
| AC6 | A notice that is a `role="status"` block, or whose first words are not the state word | T16 |
| AC7 | The control shown to a viewer, shown when the role cannot be resolved, or built on a seam that disagrees with the route's guard | T18, T19, T7 (the same role list as `requireNonViewer`) |
| AC7 | A link instead of a button, no `_csrf`, a different token from the session's, no product field | T17 |
| AC8, AC9, AC10 | The outcome wording changed, or the wrong role on the block | T20, T21, T22 |
| AC10 | The `No repository:` notice shown twice, or the outcome notice below the state notice | T23 |
| AC11 | A query value echoed, an unknown `refresh` shown, a class used with a refresh that is not `failed` | T24, T25, T26, N5 |
| AC12 | A query run before the UUID check, a product of another tenant answering 200, a repeated parameter treated as a value | T27 (resolver spy and pool spy count zero) |
| AC12a | The first product by name chosen without checking the repository, a selector with no `aria-current`, a selector for one product | T28, T29 |
| AC12b | The resolver called for a tenant with no repository, or the link pointing at a product | T30 |
| AC12c | A product with no repository sent to the resolver | T31 |
| AC13 | A product name or reason injected as markup, or the token in the page | T33, N2 |
| AC14 | Stale comment kept, sentence copied back into `journey.js`, a moved cited line not updated | T3, T4, T40, T41, T42 |
| AC14 | One of the five existing tests changed or broken | T43 |
| AC15 | A throwing resolver giving a 500 or an empty block; an unknown state giving no notice | T34 |
| Rules | `viewer`'s colleague token used for the read | T32 asserts the call receives this session's token and login |
| Rules | A new rule computed in the view (ADR-013) | T32 and T37 compare the shown text with what the resolver returned |

---

## Coverage gaps

No acceptance criterion is left without an automated test. No criterion depends on browser layout, so no gap carries the `CSS-layout-dependent` type.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| Structural check of the selector and the notice block against `DESIGN.md`'s 768px rule | AC12a, AC6 (visual form only) | Manual review, not a layout-dependent AC | Colour tokens are checked by T45; structure is manual reviewer judgment per CLAUDE.md | Verification script scenario 12; the platform owner reviews at DoR |
| A real organisation repository and a real GitHub read | AC1 to AC4 | External-dependency | Not reachable in a plain Node test | T37 uses the reader double through the real resolver; the real adapter is covered in gac-s10b1a and gac-s10b1c2 |
| Real database product query | AC12 to AC12c | External-dependency | The suite runs the fake database | T38 asserts the SQL text sent through a recording pool and the fake database branch; a real database run is not available (same gap as other fake-database stories) |
| Wording of the refusal link and the live read time limit | none | Out of scope | Story gac-s10b2b2 | Not tested here |
| Display of the state `no-product` and `not-read-test-mode` | none stated | Story silent (see Criteria that need a story edit, item 3) | The story gives `not-read-test-mode` no notice here and says `no-product` cannot arise | T35 pins no notice and no failure for both |

---

## Test Data Strategy

**Source:** Synthetic. The resolver doubles, the product list (an in-memory fake database or a pool double answering the new query), the requests (built with `journeyFixture`) and the reader double for T37 are all made by the tests.
**PCI/sensitivity in scope:** No
**Availability:** Available now (the resolver, the refresh route and the refusal sentences come from earlier merged stories)
**Owner:** Self-contained

**Response capture:** a helper `get(query, opts)` builds `journeyFixture({ session: { userId: 'u1', login: 'alice', tenantId: 't1', accessToken: 'tok-CANARY', role: 'user', csrfToken: 'c' }, query, url: '/gates?...' })`, calls `handleGetGates(req, res, pool, deps)` with a response double that records status, headers and body, and returns `{ status, body }`. The default `deps` hold `resolveTenantRules` (a spy that records its argument and returns the double's value) and `mayConfirm` (returns true). The listing file for the diagram is the real `governance/check-list.json` (the page content below the notices is not asserted except where stated).

**Products:** two ways of providing the product list. (a) The in-memory fake database, wired as the pool, seeded through its own `INSERT INTO products` and `UPDATE products SET ...` branches, used by T37 and T38. (b) A small pool double answering the new query for the tests that only need a list: `{ query: async (sql, params) => ({ rows: list[params[0]] || [] }) }` with rows `{ product_id, name, repo_owner, repo_name }`, ordered by name as the real query does. Product ids are real UUIDs so they pass the UUID check: `11111111-1111-4111-8111-111111111111` (Alpha, repository connected), `22222222-2222-4222-8222-222222222222` (Bravo, repository connected), `33333333-3333-4333-8333-333333333333` (Aardvark, no repository, sorts first by name), `44444444-4444-4444-8444-444444444444` (belongs to tenant `t2`).

**The nine classes** are read from the shared module at run time: `const W = require('src/web-ui/modules/rule-file-wording')`. Test T1 holds a frozen copy of the nine sentences and the malformed sentence exactly as in the story (so a move that changes a word is caught); every other test reads the constants from the module, so the view cannot drift. Sentences containing an apostrophe (`product-not-found`, `provider-unsupported`) are compared with `escapeText(sentence)` (exported from `routes/gates.js`), because the page escapes them.

**Resolver doubles:** `unreadable(cls)` returns `{ state: 'unreadable', class: cls }`; `noRepo`, `noFile`, `file`, `notReadTestMode`, `noProduct` and `malformed(reason)` return `{ state: ..., reason }` in the shape of `tenant-rules.js` (read from `src/web-ui/modules/tenant-rules.js`: `state`, `class`, `reason`). Malformed reasons used: `the file holds a duplicate key`, `the file is over 1 MB and cannot be read`, `the file is empty`, and `<img src=x onerror=alert(1)>` for the escaping test.

**Role seams:** `deps.mayConfirm` is `async () => true`, `async () => false`, `async () => { throw new Error('x'); }` and a function returning `undefined`. T19 omits the seam and uses real role resolution through `mayConfirm` exported from `src/web-ui/middleware/require-non-viewer.js` with sessions `{ userId: 'u1', role: 'viewer' }` and `{ userId: 'u1', role: 'user' }` (no live role adapter wired, so the cached session role is used, as `resolveRole` does).

**Repeated-parameter request:** `req.query.product` is an array `[uuid, uuid]` (the existing `queryValue` helper counts that as not a UUID), and a second request built with only `url: '/gates?product=<uuid>&product=<uuid>'` and no `query` object.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC15 | Nine class doubles, a throwing double, unknown class and state doubles | Synthetic | None | |
| AC2 to AC6 | Resolver doubles for each state, a product list | Synthetic | None | |
| AC7 | Sessions with the roles `viewer`, `user`, a missing role; a CSRF token | Synthetic | The token is a placeholder | `_csrf.generateCsrfToken(req)` is the same function the route's guard checks |
| AC8 to AC11 | Query strings with the refresh outcomes and classes | Synthetic | None | |
| AC12 to AC12c | Four products over two tenants | Synthetic | None | |
| AC13 | Markup in a reason and a product name; canary token `tok-CANARY` | Synthetic | None | |
| AC14 | `journey.js`, `gates.js`, `gates-rule-notices.js`, `rule-file-wording.js`, `governance/check-list.json` | Repository files | None | Read only; CRLF normalised to LF |

### PCI / sensitivity constraints

None. No test records a real token; the canary `tok-CANARY` is asserted absent from every page (N2).

### Gaps

The real GitHub and real database gaps above.

---

## Unit Tests

### T1: the wording module holds the nine sentences, the malformed sentence and the statuses (AC1, AC14)

- **Verifies:** AC1 and AC14 (one source)
- **Precondition:** `require('src/web-ui/modules/rule-file-wording')`; a frozen copy of the nine sentences and the malformed sentence in the test, copied from the story
- **Action:** read the exports; compare each class sentence and the malformed sentence
- **Expected result:** all nine classes are present (`repository-not-visible`, `fetch-failed`, `timeout`, `not-a-file`, `reader-not-wired`, `product-not-found`, `provider-unsupported`, `lookup-failed`, `tenant-mismatch`); each sentence equals the frozen copy word for word (including `not-a-file` ending `then confirm again` and the malformed sentence beginning `Fix the file at governance/tenant-rules.json`); the statuses are those `journey.js` had (`repository-not-visible` 502, `fetch-failed` 502, `timeout` 504, `not-a-file` 422, `reader-not-wired` 503, `product-not-found` 503, `provider-unsupported` 503, `lookup-failed` 503, `tenant-mismatch` 404); the head and tail strings of the refusal (`Rule file governance/tenant-rules.json` and the sentence ending `this refusal stops the move on to the next stage.`) are exported if the builder moved them, unchanged. The test reads names from the module and fails with a clear message listing the export names found if the builder chose other export names (the exact names are the builder's, named in the implementation plan)
- **Caught if broken:** A word changed in the move, a class lost, a status changed

### T2: `journey.js` and the gates view both require the wording module (AC14)

- **Verifies:** AC14 ("both require it")
- **Action:** read `journey.js` and the view's sources as text (CRLF normalised); match `require(` of `rule-file-wording`
- **Expected result:** `journey.js` requires the module; at least one of `routes/gates.js` and `modules/gates-rule-notices.js` requires it
- **Caught if broken:** One of the two readers keeps a private copy

### T3: no sentence literal outside the wording module (AC14)

- **Verifies:** AC14 (the check is made by reading the three source files as text)
- **Action:** read `src/web-ui/routes/journey.js`, `src/web-ui/routes/gates.js` and `src/web-ui/modules/gates-rule-notices.js` (LF normalised); for each of the nine sentences and the malformed sentence, search for a distinctive literal fragment of at least 30 characters (the first 30 characters of the sentence)
- **Expected result:** none of the ten fragments appears in any of the three files; each appears in `rule-file-wording.js`. The test also asserts each fragment appears in the module exactly once, so the control is real
- **Caught if broken:** A sentence typed again in the view or left behind in `journey.js`. The apostrophe is escaped differently in a string literal (`journey\'s`), so the fragments for `product-not-found` and `provider-unsupported` are taken from before the apostrophe

### T4: the stale comment in `journey.js` is rewritten (AC14)

- **Verifies:** AC14 ("the stale comment above `_RULE_FILE_HEAD` ... is rewritten to say the wording lives in the module")
- **Action:** read `journey.js` (LF normalised); take the comment block above `_RULE_FILE_HEAD` (or its replacement)
- **Expected result:** the comment no longer says the sentences below "are the only source for the recovery wording" and no longer says the refresh button "arrives with gac-s10b2b"; it names `rule-file-wording`
- **Caught if broken:** A stale comment that tells the next reader the wrong thing

### T5: the notices module takes `escHtml` from the shared shell (architecture constraint)

- **Verifies:** the touchpoint "requires `escHtml` from `src/web-ui/utils/html-shell.js`, never `routes/gates.js`" (7-M7, a module cycle)
- **Action:** read `src/web-ui/modules/gates-rule-notices.js` as text
- **Expected result:** it requires `html-shell` and does not require `routes/gates`; it exports `NOTICE_CSS` (a string) and the render functions (at least one function); `routes/gates.js` requires the notices module and still exports `escapeText`
- **Caught if broken:** A require cycle between the route and the module

### T6: `mayConfirm` is exported and fails closed (AC7)

- **Verifies:** AC7 and the touchpoint on `require-non-viewer.js`
- **Action:** `await mayConfirm(req)` (the function may return a plain value or a promise; the test awaits either) for sessions: no session; session with no `userId`; `{ userId, role: 'viewer' }`; `{ userId, role: 'user' }`, `'admin'`, `'engineer'`, `'product'`; `{ userId, role: null }`; `{ userId, role: 'unheard-of' }`
- **Expected result:** true for `user`, `admin`, `engineer` and `product`; false for no session, no `userId`, `viewer`, `null` and the unknown role (fail closed)
- **Caught if broken:** A viewer allowed, an unknown role allowed

### T7: `mayConfirm` and the route's guard cannot drift (AC7, 7-M1)

- **Verifies:** AC7 (built on the same `resolveRole` and the same allowed role list)
- **Action:** for every role in `['admin','engineer','product','user','viewer','team-lead',null,'']` run `requireNonViewer(req, res, next)` with a response double and `mayConfirm(req)`; also with a live role adapter wired (`setGetCurrentRole` of `require-admin.js`) that returns `viewer` for a session that cached `user`, then that throws
- **Expected result:** for each case `next` was called if and only if `mayConfirm` is true; with the adapter returning `viewer` both are false (the cached `user` is not trusted); with the adapter throwing both are false. `requireNonViewer` behaviour is unchanged (403 with `{"error":"Forbidden"}` for the denied cases). The adapter is reset in a `finally`
- **Caught if broken:** A second, separately maintained role list

### T8: the new CSS uses design tokens only and reuses `.gv-notice` (design system)

- **Verifies:** the architecture constraint "New CSS uses the design tokens only (`var(--...)`), reusing `.gv-notice`"
- **Action:** read `NOTICE_CSS`
- **Expected result:** it is a non-empty string; it contains no hexadecimal colour (`#` followed by 3 to 8 hexadecimal digits), no `rgb(` or `hsl(` literal; every colour, spacing or radius value that is not a plain number or a keyword is a `var(--...)` reference; it does not redefine `.gv-notice` itself (it adds to it); `renderGatesBody` output contains `NOTICE_CSS` inside its single `<style>` block
- **Caught if broken:** A hard-coded colour that bypasses the design system (the script check T45 also runs)

---

## Integration Tests

All use `handleGetGates` with the helper `get(...)` described in the Test Data Strategy. "Block" means the HTML element carrying `role="alert"` or `role="status"` and its text with tags stripped.

### T9: each of the nine classes shows its own sentence (AC1)

- **Verifies:** AC1
- **Precondition:** a pool double with one product that has a connected repository; the resolver double returns `unreadable(cls)` for each class in turn (nine requests, one per class)
- **Action:** `get({})` for each class
- **Expected result:** status 200; the page contains a `role="alert"` block that begins `Could not read` and contains `escapeText(W[cls].sentence)` taken from the shared constants; it contains none of the other eight sentences; for `tenant-mismatch` (which cannot arise from `/gates`) the sentence appears through the double only
- **Caught if broken:** A class mapped to another class's sentence; an apostrophe sentence not escaped; a class that falls back to `fetch-failed`

### T10: the `Could not read` notice has the fixed text (AC1)

- **Verifies:** the Fixed wording bullet
- **Action:** `get({})` with `unreadable('timeout')`
- **Expected result:** the block text (tags stripped, spaces collapsed) equals `Could not read: The rule file could not be read with your sign-in. GitHub did not answer in time. Confirm again in a minute. A colleague with access may see a different result. Moving on from a checked stage is refused for this product until it can be read.` (the class sentence read from the constants, the rest fixed); the colon follows the state word as in the story
- **Caught if broken:** A changed opener, a missing colleague sentence, a missing refusal sentence

### T11: no repository (AC2)

- **Verifies:** AC2
- **Precondition:** resolver double `noRepo` for product Alpha
- **Action:** `get({ product: <Alpha id> })`
- **Expected result:** a `role="alert"` block begins `No repository:` and contains "No repository is connected to this product, so the platform's own values apply." (apostrophe escaped) and a link whose `href` is exactly `/products/<Alpha id>`
- **Caught if broken:** A link to `/products` or no link

### T12: no rule file (AC3)

- **Verifies:** AC3
- **Action:** resolver double `noFile`
- **Expected result:** a block begins `No rule file:` and contains "No rule file was found in a repository that could be read, so the platform's own values apply."; the page does not contain `No repository:`
- **Caught if broken:** The two absences confused

### T13: malformed with a reason (AC4)

- **Verifies:** AC4
- **Action:** resolver double `malformed('the file holds a duplicate key')`
- **Expected result:** a block begins `Malformed:` and its text equals `Malformed: The rule file governance/tenant-rules.json is malformed: the file holds a duplicate key. <malformed sentence from the constants> Moving on from a checked stage is refused for this product until it is fixed.`
- **Caught if broken:** A missing reason, a missing sentence

### T14: the size limit reason is shown as given (AC4, 6-L5)

- **Verifies:** the Fixed wording bullet (reasons come from the fixed list plus the over 1 MB reason)
- **Action:** resolver doubles `malformed('the file is over 1 MB and cannot be read')` and `malformed('the file is empty')`
- **Expected result:** each reason appears in its notice exactly as given, between `is malformed: ` and the full stop that precedes the malformed sentence
- **Caught if broken:** A reason rewritten or dropped

### T15: an unreadable notice does not carry the absence words (AC5)

- **Verifies:** AC5
- **Action:** `get({})` with `unreadable(cls)` for all nine classes; take the notice and outcome markup (the string handed to `renderGatesBody` as `view.notices`, obtained by calling the notices module's render function for the double, or by taking the markup between the introductory paragraph and the legend if the function is not exported separately)
- **Expected result:** the markup does not contain `No rule file:` or `No repository:`, and no sentence of it matches `/platform[^.]*\bapply\b|platform[^.]*\bapplied\b/i`; the whole page for `unreadable('fetch-failed')` does not contain `No rule file:` or `No repository:` (this whole-page assertion covers the two state words only, as the story limits it, because the rest of the page may mention the platform)
- **Caught if broken:** An unreadable file shown with wording that says the platform values apply, which would hide an outage

### T16: each of the four notices is an alert beginning with its state word (AC6)

- **Verifies:** AC6
- **Action:** `get({})` with `noRepo`, `noFile`, `unreadable('timeout')`, `malformed('the file is empty')`
- **Expected result:** each page contains a `role="alert"` block whose text begins with, respectively, `No repository:`, `No rule file:`, `Could not read:` and `Malformed:`; none of the four is a `role="status"` block
- **Caught if broken:** A notice with the wrong role, or text before the state word

### T17: the refresh control (AC7)

- **Verifies:** AC7 (the person who may confirm)
- **Precondition:** `deps.mayConfirm` returns true; resolver `file`; product Alpha
- **Action:** `get({ product: <Alpha id> })`
- **Expected result:** the page contains a `form` with `method="post"` and `action="/gates/rules/refresh"`; inside it a `<button` element (not an anchor and not an input of type `button`) with no `tabindex="-1"` and no `disabled`, reachable by keyboard; a hidden field `name="product"` with value the Alpha id; a hidden field `name="_csrf"` whose value equals the token `_csrf.generateCsrfToken(req)` returns for the same session (the test calls it with the same request, the same way the handler does); the field is placed by `csrfField`
- **Caught if broken:** A link in place of a button, a token from another session, no product field

### T18: a viewer and an unresolvable role see no control (AC7)

- **Verifies:** AC7 and the fail-closed rule
- **Action:** `get({})` with `deps.mayConfirm` returning false; returning `undefined`; rejecting with an error; and with `deps.mayConfirm` absent but a session with no role and no `userId`
- **Expected result:** all four answer 200 with the notice (if any) and the diagram, and none of the four pages contains `/gates/rules/refresh` or a `name="_csrf"` field
- **Caught if broken:** A control shown when the role is unknown

### T19: real role resolution, a viewer and a user (AC7, 7-M1)

- **Verifies:** AC7 ("one test uses the real role resolution ... so the `deps.mayConfirm` seam is not the only evidence")
- **Precondition:** no `deps.mayConfirm` given, so `handleGetGates` calls the real `mayConfirm`; sessions `{ userId: 'u1', role: 'viewer' }` and `{ userId: 'u2', role: 'user' }`
- **Action:** two requests against the same pool and resolver double
- **Expected result:** the `user` page contains the form posting to `/gates/rules/refresh`; the `viewer` page does not. Two differently-roled people give two different, individually correct outcomes (the injectable adapter rule, point 4)
- **Caught if broken:** A seam that is the only place the role is read, or a real call that always returns the same answer

### T20: too soon (AC8)

- **Verifies:** AC8
- **Action:** `get({ product: <id>, refresh: 'too-soon' })`
- **Expected result:** the page contains `Refreshed less than 30 seconds ago.` inside a `role="status"` block (not an alert)
- **Caught if broken:** Wrong sentence or role

### T21: a failed refresh with a class (AC9)

- **Verifies:** AC9
- **Action:** `get({ product: <id>, refresh: 'failed', class: 'timeout' })`
- **Expected result:** the page contains `Could not refresh (timeout); the earlier copy is still in use.` inside a `role="alert"` block
- **Caught if broken:** The class dropped or the block a status

### T22: refresh ok, and refresh no-repository (AC10)

- **Verifies:** AC10
- **Action:** `get({ product: <id>, refresh: 'ok' })`; then `get({ product: <id>, refresh: 'no-repository' })` with the resolver double returning `file`
- **Expected result:** first page: `Refreshed.` in a `role="status"` block. Second page: the `No repository:` notice (a `role="alert"` block beginning `No repository:`)
- **Caught if broken:** `ok` shown as an alert; `no-repository` not shown

### T23: the `No repository:` notice appears once, and the outcome sits above the state notice (AC10, 7-M5)

- **Verifies:** the Refresh bullet ("A page never carries the `No repository:` notice twice"; "The refresh outcome notice sits directly above the state notice")
- **Action:** (a) `refresh=no-repository` with the resolver double `noRepo`; (b) `refresh=no-repository` with the resolver double `noFile`; (c) `refresh=ok` with the resolver double `unreadable('timeout')`; (d) `refresh=failed&class=timeout` with `malformed('the file is empty')`
- **Expected result:** (a) exactly one occurrence of `No repository:`; (b) the notice for the outcome (`No repository:`) and the state notice (`No rule file:`) are both present, one occurrence of `No repository:`; (c) the `Refreshed.` block starts before the `Could not read:` block in the page and no other block lies between them; (d) the `Could not refresh (timeout)` block directly precedes the `Malformed:` block
- **Caught if broken:** A doubled notice, or an outcome notice below the state notice

### T24: a class carrying markup is not echoed (AC11)

- **Verifies:** AC11, 6-M5
- **Action:** `get({ product: <id>, refresh: 'failed', class: '<script>alert(1)</script>' })`
- **Expected result:** the page contains `Could not refresh (fetch-failed)`; it does not contain `<script>alert`, `alert(1)` or the raw given text; it does not contain the given text in escaped form either (`&lt;script&gt;alert`)
- **Caught if broken:** A value echoed, escaped or not

### T25: an unknown refresh value shows nothing (AC11)

- **Verifies:** AC11
- **Action:** `get({ product: <id>, refresh: '<b>hacked</b>' })`, also `refresh: 'OK'`, `refresh: ''` and `refresh` given as an array
- **Expected result:** the page shows no refresh notice (no `Refreshed`, no `Could not refresh`) and does not contain `hacked` or the given text
- **Caught if broken:** An unknown value echoed or mapped to a notice

### T26: a failed refresh with no class, and a class with another outcome (AC11, 7-M5)

- **Verifies:** AC11 and the Refresh bullet
- **Action:** `refresh=failed` with no `class`; `refresh=failed&class=nonsense`; `refresh=ok&class=timeout`; `refresh=too-soon&class=timeout`; `refresh=failed&class=<each of the nine>`
- **Expected result:** the first two show `Could not refresh (fetch-failed)`; the third shows `Refreshed.` and no `(timeout)`; the fourth shows the too-soon sentence and no `(timeout)`; each of the nine classes is shown as itself (a known class is displayed from the fixed set, never from the query text)
- **Caught if broken:** A missing class crashes or prints `undefined`; a class applied to the wrong outcome

### T27: a bad product is a 404 before any query (AC12)

- **Verifies:** AC12 and 7-M3
- **Precondition:** the resolver spy and a pool spy that counts every query
- **Action:** `get({ product: 'not-a-uuid' })`; `get({ product: '<script>' })`; `get({ product: <the tenant t2 product id> })` (a UUID of another organisation's product); `get({ product: '99999999-9999-4999-8999-999999999999' })` (a UUID that is nobody's); `get({ product: [id, id] })` and the url-only repeated form
- **Expected result:** status 404 in all six; the resolver spy has zero calls; for the first, second, fifth and sixth requests the pool spy has zero queries (the check is made before any query for the non-UUID and repeated cases); for the foreign and unknown UUIDs the only query is the tenant scoped product list and the body does not name a product of the other tenant
- **Caught if broken:** An existing product of another organisation answering 200, the resolver called before the ownership check, a repeated parameter used as its last value

### T28: the default product and the selector (AC12a)

- **Verifies:** AC12a
- **Precondition:** tenant `t1` has Aardvark (no repository, sorts first), Alpha and Bravo (both connected)
- **Action:** `get({})`
- **Expected result:** the resolver is called once, with Alpha's id (the first product by name that has a connected repository, not Aardvark); the selector lists all three products by name as links (`/gates?product=<id>`), Alpha's link carries `aria-current="page"` and the other two do not
- **Caught if broken:** The first product chosen without looking at the repository; a selector listing only products with a repository

### T29: the selector for another product, and no selector for one product (AC12a)

- **Verifies:** AC12a ("no selector when the tenant has one product")
- **Action:** `get({ product: <Bravo id> })`; then a tenant with only Alpha
- **Expected result:** the first page marks Bravo's link `aria-current="page"` and not Alpha's, and the resolver is called with Bravo's id; the second page contains no selector (no list of product links and no `aria-current="page"`)
- **Caught if broken:** The current product not marked; a one-item selector

### T30: no product with a connected repository (AC12b)

- **Verifies:** AC12b
- **Action:** `get({})` for a tenant with only Aardvark (no repository); and for a tenant with no products at all
- **Expected result:** both pages show the `No repository:` notice whose link `href` is exactly `/products`; the resolver spy has zero calls
- **Caught if broken:** The resolver called with nothing, or a link to a product that does not exist

### T31: a product with no connected repository (AC12c)

- **Verifies:** AC12c
- **Action:** `get({ product: <Aardvark id> })`
- **Expected result:** the `No repository:` notice with a link whose `href` is exactly `/products/<Aardvark id>`; the resolver spy has zero calls; the selector (three products) is still shown with Aardvark marked current
- **Caught if broken:** The resolver called for a product known to have no repository

### T32: what the resolver is called with, and whose token (state bullet)

- **Verifies:** the "What the view shows" bullet: the call is `{ journeyTenantId: null, sessionTenantId, productId, pool, token, login }`
- **Action:** `get({ product: <Alpha id> })` for sessions with tokens `tok-ALICE` and `tok-BOB` (two requests)
- **Expected result:** exactly one call per request; its argument has `journeyTenantId` strictly `null`, `sessionTenantId` equal to the session's tenant id, `productId` equal to Alpha's id, `pool` equal to the pool given, `token` equal to that request's own session `accessToken` and `login` to its own login (the viewer's own token, never a colleague's); the page for the first request does not contain the second's token and vice versa
- **Caught if broken:** `journeyTenantId` taken from the query, a shared or cached token, `req.session.token` read instead of `accessToken`

### T33: escaping and no token (AC13)

- **Verifies:** AC13
- **Action:** `get({})` with `malformed('<img src=x onerror=alert(1)>')`; with a product named `<b>Evil & Co</b>` in the list; with `unreadable('<i>x</i>')` (a class double that is markup, which is unknown and so shown as `fetch-failed`)
- **Expected result:** the reason appears as `&lt;img src=x onerror=alert(1)&gt;` and the raw text `<img src=x` appears nowhere; the product name appears as `&lt;b&gt;Evil &amp; Co&lt;/b&gt;` in the selector; the markup class never appears in raw or escaped form; `tok-CANARY` appears in none of the pages
- **Caught if broken:** An unescaped reason or product name (MC-SEC-01), a token in a hidden field or script

### T34: a throwing resolver, an unknown class, an unknown state (AC15)

- **Verifies:** AC15 and 7-M4
- **Action:** `get({})` with the resolver double throwing; returning `{ state: 'unreadable', class: 'something-new' }`; returning `{ state: 'something-new' }`; returning `undefined`; returning `null`; returning `{ state: 'unreadable' }` with no class; and a double that returns a rejected promise
- **Expected result:** status 200 in every case; the throwing and rejected doubles show the `Could not read` notice for `lookup-failed` (its constant sentence); the unknown class, the unknown state, `undefined`, `null` and the missing class show the `Could not read` notice for `fetch-failed`; in no case is the notice block empty; the error text of the thrown error never appears in the page (the double throws an error with the message `SECRET-DETAIL`)
- **Caught if broken:** A 500, an empty block that reads as "all well", an error message shown

### T35: the states with no notice here, and the double-only states (state table, 6-M4)

- **Verifies:** the state table of the story
- **Action:** `get({})` with resolver doubles `file`, `notReadTestMode`, `noProduct`, `unreadable('product-not-found')` and `unreadable('tenant-mismatch')`
- **Expected result:** `file` and `not-read-test-mode`: status 200 and none of the four notice words in the page, no failure; `product-not-found` and `tenant-mismatch`: the `Could not read` notice with the class sentence from the constants; `no-product`: status 200 and no failure (the story says it cannot arise and gives it no display, so the test pins only "no crash and no raw state name shown"; see Criteria that need a story edit, item 3)
- **Caught if broken:** A notice shown for a file that was read fine; a crash on a state the story says cannot arise

### T36: with no pool the view is unchanged (touchpoints bullet)

- **Verifies:** "With no pool the view shows no product section and is otherwise unchanged"
- **Action:** `get({}, { pool: null })`, with and without a `product` parameter
- **Expected result:** status 200 (a `product` parameter is not validated without a pool, as no product list exists; the test pins 200 and no resolver call, and flags this in the notes); the page has no `role="alert"` block from this story, no selector, no refresh form and no resolver call; the diagram and the legend are present and the page text outside `<style>` equals the page produced by the unchanged earlier handler for the same request (compared with a stored expected structure: the introductory paragraph is followed directly by the legend list)
- **Caught if broken:** A notice or a selector with no database, a crash on a null pool

### T37: the real resolver and the real wiring, with a reader double (rules outside the ACs)

- **Verifies:** the view takes the real resolver when `deps.resolveTenantRules` is absent
- **Precondition:** `NODE_ENV=test`; the fake database wired; a product seeded through its own `INSERT INTO products` and `UPDATE products SET ...` branches with a connected repository; fresh `tenant-rules.js` and its reader module required per test; a reader double that returns `{ outcome: 'unreadable', class: 'timeout' }`, then `{ outcome: 'no-file' }`, then text `{"schemaVersion":1,` ... with a duplicate key, then valid text
- **Action:** `get({})` four times with no `deps.resolveTenantRules`
- **Expected result:** the four pages show, in turn, the `Could not read` notice with the `timeout` sentence, the `No rule file:` notice, the `Malformed:` notice with a reason from the fixed list, and no notice; with no reader wired and `NODE_ENV=test` the page shows no notice and no failure (`not-read-test-mode`). The assertions compare the shown text with the shared constants and with what the resolver returned, never with a rule computed in the view (ADR-013)
- **Caught if broken:** A view that works only with the double

### T38: the new product query and the fake database branch (touchpoints bullet)

- **Verifies:** `listProductsWithRepoForTenant(pool, tenantId)` and its explicit fake database branch (7-M2)
- **Action:** (a) call the function on a recording pool double and read the normalised SQL and parameters; (b) call it on the fake database seeded with three products of tenant `t1` (names out of alphabetical order, one with no repository) and one of `t2`; (c) check the pattern `/FROM products WHERE tenant_id/` against the SQL text of (a)
- **Expected result:** (a) the statement selects `product_id`, `name`, `repo_owner`, `repo_name`, filters on `tenant_id = $1` with the tenant id the only parameter, and orders by `name`; (b) it returns the three `t1` rows ordered by name with exactly those four keys, a product with no repository carries null (or empty) `repo_owner` and `repo_name`, nothing of `t2`, and an empty list for an unknown tenant; (c) the SQL text does not match `/FROM products WHERE tenant_id/`, so the `fakePool` of `tests/check-gac-s2-gates-view.js` does not answer it by accident
- **Caught if broken:** A query with no tenant filter, an unordered list, a fake database that returns another tenant's product, a SQL text that collides with the existing fake pool's pattern

### T39: the form matches the existing route (AC7, touchpoints)

- **Verifies:** the control posts to what already exists
- **Action:** read `src/web-ui/server.js` and `routes/gates.js` as text (LF normalised); take the form from the T17 page
- **Expected result:** the form's `action` equals the path server.js routes (`/gates/rules/refresh`, POST, behind `authGuard` and `requireNonViewer`); the form fields are `product` and `_csrf`, the two names `handlePostRulesRefresh` reads (`req.body.product`, and the CSRF guard); the value in `product` passes the route's UUID pattern; every outcome `handlePostRulesRefresh` can redirect to (`ok`, `too-soon`, `no-repository`, `failed` with each of the nine classes it allows) is rendered by the view with fixed wording (a loop over the route's outcomes)
- **Caught if broken:** A form field renamed in only one place; an outcome the route can produce and the view cannot show

---

## Hygiene and regression tests (Category F and AC14)

| Test | Kind | What it does |
|------|------|--------------|
| T40 | Hygiene | Runs `node scripts/check-gate-list.js` as a child process; expects exit code 0 and the last line `OK` (the move of sentences out of `journey.js` shifts cited lines, which the builder updates) |
| T41 | Hygiene | Reads `governance/check-list.json` (CRLF normalised to LF); for every entry citing `src/web-ui/routes/journey.js` confirms the line at the cited number of the real file contains the cited text, including the citation tests of the confirm refusal test (T58 to T60 there); at least 14 `journey.js` entries still exist |
| T42 | Hygiene (control) | Inserts one line near the top of the real `journey.js` text in memory and applies T41's check; expects at least one entry to fail, so the check can fail |
| T43 | Regression | Runs `node tests/check-gac-s10b1c1-confirm-refusal.js`, `node tests/check-gac-s10b1c2-relay-wiring.js`, `node tests/check-gac-s10c2-web-modes.js`, `node tests/check-gac-s2-gates-view.js` and `node tests/check-gac-s3-gate-panel.js` as child processes, each unchanged; expects exit 0 for each (measured at the end of this story on its own; gac-s10b2b2 then changes the assertions it lists) |
| T44 | Hygiene (Category F) | Runs `node scripts/check-journey-fixture-usage.js tests/check-gac-s10b2b1-gates-view-notices.js`; expects exit code 0 (the new file builds every request with `journeyFixture`, and if it requires `journey.js` it defines no local request builder) |
| T45 | Hygiene (design) | Runs `node scripts/check-design-tokens.js` on `src/web-ui/routes/gates.js`, `src/web-ui/modules/gates-rule-notices.js` and `src/web-ui/modules/rule-file-wording.js`; expects exit code 0 for each (the repository's own hard block `H-DESIGN` at DoR runs the same script) |

- **Verifies:** AC14 (T40 to T43) and the design system track (T45). T40, T41 and T43 pass today as regression guards and fail if the build moves a cited line without updating the list or changes an existing assertion; T42 proves they can fail; T44 and T45 are hygiene checks on the new files.
- **Caught if broken:** The sentences move out of `journey.js` and the cited lines shift, so `check-gate-list` fails; a changed existing test; a colour that is not a token.

---

## NFR Tests

### N1: performance, with no claim the build cannot keep

- **NFR addressed:** Performance
- **Measurement method:** with the resolver double counting calls, open the view twice in a row; assert the handler calls the resolver exactly once per view and the page renders through one call to `readRulesForView` (read as text: `gates.js` defines a function named `readRulesForView` and the resolver is called from it only). With the real resolver (T37's setup) and a warm record, open the view twice and measure the second view's time for information only
- **Pass threshold:** one resolver call per view; the structural assertion on `readRulesForView` (so gac-s10b2b2's time limit wraps one place). The test never asserts 50 milliseconds on a cold record or the first view; a warm-record timing, if printed, is informational and not an assertion
- **Tool:** Node assert; no timing assertion

### N2: security

- **NFR addressed:** Security
- **Measurement method:** across every page produced in the file (collect them in an array as the tests run), scan for the canary token `tok-CANARY` and for the text of a thrown error `SECRET-DETAIL`; assert the product list query takes the session's tenant as its only parameter (T38) and a product of another tenant never reaches the resolver (T27)
- **Pass threshold:** neither string in any page; no cross-tenant product reaches the resolver; escaped output (T33)
- **Tool:** Node assert

### N3: accessibility

- **NFR addressed:** Accessibility
- **Measurement method:** across the pages of T16, T17, T20, T21 and T22 read the roles and elements
- **Pass threshold:** the four notices and a failed refresh are `role="alert"` blocks that begin with their state word (or `Could not refresh`); `Refreshed.` and the too-soon sentence are `role="status"`; the refresh control is a `button` element inside a form with no negative `tabindex`; the selector marks the current link with `aria-current="page"`. No colour or layout assertion is made
- **Tool:** Node assert on markup text

### N4: audit, display only

- **NFR addressed:** Audit ("The refresh is not recorded; display only")
- **Measurement method:** open the view with each `refresh` outcome on a recording pool double and on the fake database
- **Pass threshold:** every statement sent is a `SELECT`; none is an `INSERT`, `UPDATE`, `DELETE` or `CREATE`; the fake database's results table has no new row
- **Tool:** Node assert on SQL text and row counts

### N5: request values are never echoed

- **NFR addressed:** Security (6-M5)
- **Measurement method:** a table of hostile values (`<script>x</script>`, `"><img src=x>`, `javascript:alert(1)`, a 5000 character string, a string with a newline and a null byte) given as `refresh`, as `class` (with `refresh=failed`) and as `product`
- **Pass threshold:** for `refresh` and `class` the page is status 200 and holds none of the given text, escaped or not; for `product` the answer is 404 and holds none of the given text. No value appears in a link, an attribute or a script
- **Tool:** Node assert

---

## Out of Scope for This Test Plan

- The refusal link in the confirm refusal, the live read time limit and its 10 second memory (gac-s10b2b2).
- Labels for rows recorded before rule files existed or with no product (gac-s20).
- Reading, caching and refusing (gac-s10b1a to gac-s10b1c2); recording (gac-s10b2a); the settings block (gac-s10c4a, gac-s10c4b); the file's own text in the view (gac-s19).
- The structural 768px review of the selector and notices (a manual owner review at DoR, scenario 12 of the verification script).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the owner and for definition of ready:

1. **Export names (T1, T5, T15).** The story names the modules and `NOTICE_CSS`, `readRulesForView`, `listProductsWithRepoForTenant` and `mayConfirm`, but not the export names of the render functions or of the wording module's constants. The tests read what the implementation plan names; DoR should require the plan to list them so the test file can import them without guessing.
2. **AC5 and the notice markup.** The test needs the string handed to `view.notices`. If no function returns it on its own, T15 takes the markup between the introductory paragraph and the legend. Suggested edit: say that the notices module exports a function returning that string.
3. **State `no-product` has no stated display.** The story says it cannot arise, and the unknown-state rule says "an unknown state shows `Could not read` for `fetch-failed`". If `no-product` is treated as unknown by the code, it shows that notice; if treated as known, nothing. T35 pins only "no crash and no raw state name". Suggested edit: one sentence saying which.
4. **A `product` parameter with no pool (T36).** The story says "with no pool the view shows no product section and is otherwise unchanged", but does not say whether a bad `product` value is a 404 without a pool. T36 pins 200 and no resolver call. Suggested edit: say so.
5. **Whether the selector appears with the `No repository:` notice of AC12b and AC12c.** AC12c implies the selector still shows (the tenant has products); T31 asserts it. Suggested edit: one phrase.
6. **A viewer and the refresh outcome notice.** The story does not say whether a viewer sees the outcome of a refresh somebody else made (the redirect arrives only for the person who posted). T18 asserts only that the control is hidden. No edit needed unless the owner wants the outcome hidden too.
7. **AC14 spans two timings.** The five existing tests must pass "with no assertion changed" at the end of this story, while gac-s10b2b2 later changes the assertions it lists. T43 asserts the first; the two stories are verified together at release.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Selector and notice layout at 768px | Not a markup assertion | Manual owner review at DoR; scenario 12 of the verification script |
| Real GitHub and real database | Not reachable in a plain Node test | T37 (reader double through the real resolver), T38 (SQL text and fake branch) |
| Cited lines in `check-list.json` | Moving the sentences out of `journey.js` shifts 14 or more cited lines | T40 to T42 |
| Existing tests that run the changed handler | `fakePool` in the two gates tests may need a repository column or a different match | T43 runs all five unchanged; any change to their `fakePool` is a listed, test-only change with the assertion text unchanged |
| Hand-rolled requests | Tests that touch `journey.js` must use the shared fixture | T44 |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file normalises CRLF to LF first |
| A cold-record timing claim | The story forbids it | N1 asserts structure and call counts, never 50 ms |
