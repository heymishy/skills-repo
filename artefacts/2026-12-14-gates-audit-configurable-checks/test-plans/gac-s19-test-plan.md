## Test Plan: Show an organisation's own rule file text inside the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s19.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s19-review-2.md`; 0 HIGH; 2-M1 and 2-M2 applied to the story, 2-M3 is an open owner choice).

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a control or regression guard. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), HTML (hypertext markup language), CSS (cascading style sheets), CRLF (the Windows carriage return and line feed line ending), LF (line feed), BOM (byte order mark), SHA-256 (Secure Hash Algorithm, 256 bit), ISO 8601 (the international date and time text format), DoR (definition of ready), B2 (the CLAUDE.md rule that every criterion only a browser rendering CSS layout can verify is classified at DoR), px (pixels). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node; Playwright specs live in `tests/e2e/` and are not part of `npm test`. Each file is to stay under about 30 seconds alone.

**Proposed test files (two new, one amended):**
1. `tests/check-gac-s19-rule-text.js` (new, plain Node, built-in `assert`, same shape as `tests/check-gac-s10c4b-gates-states.js`: `process.env.NODE_ENV = 'test'`, a local `test(name, fn)` collector). It calls the exported `buildSettingsView` for the display tests, `handleGetGates(req, res, pool, deps)` with the seams `deps.resolveTenantRules`, `deps.loadPlatformFloors` and `deps.latestRuleFileHash` (a hash double returning `null`, so the hash line is never the reason a test fails), and, for the tests marked REAL, the real resolver and cache with reader doubles (`setReadTenantRulesFile`, `setCheckRepositoryReadable`, reset to `null` and `resetRulesCache()` in a `finally`). It does not require `routes/journey.js` (Category F does not apply).
2. `tests/e2e/gac-s19-rule-text-view.spec.js` (new, Playwright), using the seam of `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`: page body rendered with `renderShell` and `renderGatesBody`, served through `page.route('**/gates-fixture', ...)`, no server change.
3. `tests/check-gac-s10b1a-resolve-tenant-rules.js` (amended): the `FIELDS` list gains `text` (fourteen fields).

**Fixtures:** none stored. The file texts are built in memory in the tests: a valid file (the raised fixture `tests/fixtures/gac-s10c-tenant-rules-raised.json`, which exists), a hostile text (`</pre><script>alert(1)</script><img src=x onerror=1>"a" & <b>`) placed in the `note` key and, for a malformed case, as a stray line after the JSON, a BOM plus CRLF copy of the valid file, an invalid UTF-8 buffer, a 10241 byte file, and a 1 MB `too-large` reader outcome. Two organisations (`t-a`, `t-b`) with different files use a fake pool as in gac-s10c4b.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | `file` state: closed `details`, plain text in a focusable `pre`, schema version, hash and read time once each | 4 (T1 to T4) | 1 (T5, REAL) | - | - | - | green |
| AC2 | Hostile text is escaped in `file` and `malformed`; nothing introduced | 3 (T6 to T8) | - | - | - | - | green |
| AC3 | `malformed` within the size limit: text, hash, read time; no schema version line; reason not repeated | 3 (T9 to T11) | 1 (T12, REAL) | - | - | - | green |
| AC4 | Over 10240 bytes, `too-large` and empty file | 2 (T13, T14) | 2 (T15, T16, REAL) | - | - | - | green |
| AC5 | No block and no file text in the eight no-text states, including a colleague's cached read | 3 (T17 to T19) | 2 (T20, T21, REAL) | - | - | - | green |
| AC6 | Other organisation's or missing product id: identical 404, no resolver call; 20 repeats; no cross organisation text | - | 3 (T22 to T24) | - | - | Tier 3 exposure measure | green |
| AC7 | Hash shown equals SHA-256 of the shown text and the resolver's and recorded hash (BOM and CRLF file) | 1 (T25) | 2 (T26, T27, REAL) | - | - | - | green |
| AC8 | Fourteen fields; `text` only in two states; nothing recorded, logged or remembered; one resolver call and one read | 2 (T28, T29) | 3 (T30 to T32) | - | - | - | green |
| AC9 | Layout at 320, 767, 768 and 1024 with a long unbroken line | - | - | 5 (E1 to E5) | - | CSS layout: automated visual test (B2) | green, but never run before build |

---

## Unit and integration tests (`tests/check-gac-s19-rule-text.js`)

**T1 (AC1).** `buildSettingsView` with a `file` resolved object carrying `text` returns exactly one `details` element with `data-gv="rule-text"`, closed (no `open` attribute), whose summary reads `Rule file text (governance/tenant-rules.json)`. Fails until the render function exists.
**T2 (AC1).** The `pre` inside it is `tabindex="0"` and has an `aria-label` that names `governance/tenant-rules.json`.
**T3 (AC1).** The block holds `Schema version: 1`, `Hash (SHA-256 of this text): ` followed by the 64 hex characters and `Read at: ` followed by the ISO 8601 UTC string of `readAt`, each exactly once.
**T4 (AC1).** The visible text of the `pre` (tags removed, entities decoded) equals the resolved `text` exactly (line breaks kept).
**T5 (AC1, REAL).** `handleGetGates` with the real resolver and cache, a reader double serving the raised fixture and a readable double: status 200, the page contains the block, and the visible text equals the fixture normalised.
**T6 (AC2).** Hostile `note` file in state `file`: the page contains `&lt;/pre&gt;&lt;script&gt;` and no `<script>alert(1)` and no `<img src=x`; counts of `<pre`, `<script` and `<img` elements in the block are exactly 1, 0 and 0.
**T7 (AC2).** The same text in state `malformed` (a stray line after the JSON): the same assertions.
**T8 (AC2).** The visible text equals the hostile text (the escaping is lossless: `&` appears as `&amp;` in the source and as `&` when decoded) and the text `"a"` keeps its quotes.
**T9 (AC3).** `malformed` within the limit: the block is shown with the text, the hash and `Read at`.
**T10 (AC3).** In that block there is no `Schema version:` line.
**T11 (AC3).** The reason string passed as `reason` appears in the page zero times from this block (it is the notice's, so with the notices module not in this unit test, the settings block holds it zero times).
**T12 (AC3, REAL).** Real resolver with a duplicate key file: state `malformed`, `text` equals the normalised file, block shown; with invalid UTF-8 bytes the text is shown with the replacement character and the block is shown.
**T13 (AC4).** `malformed` with `text` `null` and a hash: no `pre`, the line `The file text is not shown: the file is over the 10 KB limit.`, the hash line shown.
**T14 (AC4).** `malformed` with `text` `null` and hash `none`: the same line, no hash line.
**T15 (AC4, REAL).** A 10240 byte file is `file` or `malformed` per its content and its text is shown (boundary control); a 10241 byte file gives `text` `null` and the line.
**T16 (AC4, REAL).** Reader outcome `too-large`: `text` `null`, the line shown, no file text in the page; and an empty file (`''`) is `malformed` with the block shown and an empty `pre`.
**T17 (AC5).** For each resolved state `no-file`, `no-repository`, `unreadable` (every class of `rule-file-wording`) and `not-read-test-mode`, even with a `text` string deliberately present on the double (a defence in depth control): no `data-gv="rule-text"`, and the canary text appears nowhere in the page.
**T18 (AC5).** A tenant with no product with a connected repository, a resolver that throws and a resolver that returns an unknown state through `handleGetGates`: status 200, no block, canary absent.
**T19 (AC5).** `resolved` `null` and a non object: no block.
**T20 (AC5, REAL).** One cache, two logins: `ann` reads the file with a readable double (cached); then `bob` opens `/gates` with a readable double that answers `repository-not-visible`: bob's page has the `Could not read` state (no block), the canary file text appears zero times, while ann's page still shows the text (the control).
**T21 (AC5, REAL).** `NODE_ENV=test` with no reader wired: the platform values and the test mode line, no block.
**T22 (AC6).** `handleGetGates` for tenant `t-a` asking for a product id that belongs to `t-b`, and for a well formed id that exists nowhere: both answers have status 404, body `Not found` and the same headers; the resolver double is called zero times.
**T23 (AC6).** The same two requests 20 times in a loop: 40 answers identical, zero resolver calls.
**T24 (AC6, REAL).** Two organisations with different canary files, real resolver and cache: 20 alternating page requests for each person: no page for `t-a` contains `t-b`'s canary text or hash, and the reverse; each page contains its own organisation's.
**T25 (AC7).** For a resolved object built by the real `interpretTenantRules` from the BOM plus CRLF copy, the hash shown equals the SHA-256 computed in the test from the visible text, and the visible text has no BOM and no CR.
**T26 (AC7, REAL).** The hash shown equals the resolver's `hash` field for the same read.
**T27 (AC7, REAL).** `runAndRecord` with that resolved object records `rule_file_hash` equal to the hash shown (uses the fake store of the gac-s10b2a tests).
**T28 (AC8).** The resolver result has exactly the fourteen keys in every state (a table over `file`, `malformed` within limit, `malformed` over limit, `no-file`, `unreadable`, `no-repository`, `no-product`, `not-read-test-mode`).
**T29 (AC8).** `text` is a string only for `file` and `malformed` within the limit, and `null` for all others.
**T30 (AC8).** The row recorded by `runAndRecord` for a `file` state holds the canary text in none of its columns (`JSON.stringify` of the whole row).
**T31 (AC8).** Console output captured during a page request and a refresh holds no canary text (and no token).
**T32 (AC8).** The view memo's stored values hold a class and a time only after an unreadable page, and one resolver call and one reader read occur per page.

**Hygiene tests.** H1: `gates-rule-text.js` requires only `escHtml` from `utils/html-shell` (no `routes/gates.js`, no cycle). H2: the styles it adds use `var(--` tokens only and contain no `#` colour, `rgb(`, or named colour (so `scripts/check-design-tokens.js` has nothing to report). H3: `routes/gates.js` and `src/web-ui/server.js` do not mention the new module (the contract's untouched claim). H4: the files hold no personal names, tokens or private addresses. H5: every test restores the reader setters and `resetRulesCache()` in a `finally`.

**Non-functional tests.** N1 security: all of T6 to T8 and T24. N2 accessibility: T2 plus a check that the `summary` is a native element (no `tabindex="-1"`, no `aria-hidden`, no script handler). N3 performance: the block adds at most 10 KB plus a fixed amount of markup to the page for a 10240 byte file, and the builder runs in under 100 milliseconds (an upper bound, as in gac-s10c4a N1).

## Browser tests (`tests/e2e/gac-s19-rule-text-view.spec.js`, AC9)

Located only by `data-gv="settings"`, `data-gv="rule-text"`, `pre` and `div.gv`. The page body is built with the real `buildSettingsView` and a `file` resolved object whose text holds one 400 character line with no break opportunity plus several normal lines, with the `details` element opened by the test.
**E1.** The spec renders the real page body and serves it through `page.route`; asserts no server file is changed (the spec requires neither `server.js` nor `playwright.config.js`).
**E2.** At 1024: `documentElement.scrollWidth` and `body.scrollWidth` are not greater than `clientWidth`; the `pre`'s right edge is within the container `div.gv` (2 pixel tolerance).
**E3.** At 768 and 767: the same two assertions, and the `pre` is at least as tall as one line (it is not collapsed).
**E4.** At 320: the `pre` and the settings block container are not wider than their parent (`scrollWidth <= clientWidth` for the container; the `pre` either wraps or scrolls inside its own box, so the container is not wider than the viewport); the whole document at 320 is not asserted (open owner choice, as gac-s10c4b).
**E5.** At all four widths no block level element (`p`, `li`, `td`, `th`, `div`, `h2`, `h3`) inside the settings block has `scrollWidth` greater than `clientWidth`, and the summary is reachable by the Tab key and opens with Enter.

Playwright could not be run at planning time: E1 to E5 have never run against a built page.

## Coverage gaps and notes

- AC9 is the only CSS layout criterion and is classified as an automated visual test (above). RISK-ACCEPT is the permitted alternative and is not chosen.
- The unauthenticated request is `authGuard` in `server.js`, untouched and tested elsewhere.
- Mock shape (CLAUDE.md): T5, T12, T15, T16, T20, T24 use reader doubles shaped as the real adapter returns (`{ outcome: 'text', text }`, `{ outcome: 'too-large' }`, `{ outcome: 'readable' }`, `{ outcome: 'unreadable', class }`), read from `src/web-ui/adapters/tenant-rules-reader.js`. The fake pool must answer `listProductsWithRepoForTenant` and `getProductRepoForTenant` as the built functions do (check at build, as in gac-s10c4b note 5).
- No injectable adapter is added (H-ADAPTER not applicable beyond reusing the existing reader and `deps` seams).
