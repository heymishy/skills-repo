## Test Plan: Show the gates view when there is no organisation column, when a platform file is faulty, and at four widths

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-19
**Review status:** PASS, run 8 (`review/gac-s10c4b-review-8.md`; 0 HIGH). Its 4 MEDIUM findings (8-M1 to 8-M4) were applied to the story; run 7 (`review/gac-s10c4b-review-7.md`) findings 7-M1 to 7-M6 are answered in the story. 7-L4 (B2 names a screenshot comparison, the owner approved geometry assertions) and the 320 pixel scope are open owner choices, listed under "B2 classification" below. The siblings gac-s10b2b1, gac-s10b2b2 and gac-s10c4a are released together with this story.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard or a control. Abbreviations used here: AC (acceptance criterion), NFR (non-functional requirement), HTTP (hypertext transfer protocol), HTML (hypertext markup language), CSS (cascading style sheets), JSON (JavaScript Object Notation), ISO 8601 (the international date and time text format), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), B2 (the CLAUDE.md rule that every criterion only a browser rendering CSS layout can verify is classified at DoR), CI (continuous integration), ADR (architecture decision record), DOM (document object model), px (pixels). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node; Playwright specs live in `tests/e2e/` and run through the Playwright configuration, not through `npm test`.

**Proposed test files (two):**
1. `tests/check-gac-s10c4b-gates-states.js` (plain Node, built-in `assert`, same shape as `tests/check-gac-s2-gates-view.js`: `process.env.NODE_ENV = 'test'`, a local `test(name, fn)` collector). Holds the unit tests T1 to T23 (AC1 to AC7), the hygiene tests H1 to H4 and the NFR tests N1 to N3. It calls `handleGetGates(req, res, pool, deps)` from `src/web-ui/routes/gates.js` with a plain request object, a response double that records `writeHead` and `end`, a fake pool and `deps` doubles (`deps.resolveTenantRules`, `deps.loadPlatformFloors`, `deps.latestRuleFileHash`, the seams named by gac-s10c4a). It does not require `src/web-ui/routes/journey.js`, so the shared journey fixture rule (Category F) does not apply to it; H4 asserts that.
2. `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright, same shape as `tests/e2e/gac-s2-gates-view.spec.js`: the page body is rendered with `renderShell` and `renderGatesBody`, served through `page.route('**/gates-fixture', ...)`, modules loaded with plain `require`, no server and no change to `playwright.config.js`). Holds E1 to E8 (AC8 to AC12) and the hygiene test H5 on its own source.

**Proposed fixture files:** none new for this story. Reused, committed by earlier stories: `tests/fixtures/gac-s10c-tenant-rules-raised.json` (both minimums 4, exists). Everything else (corrupt platform files, resolver states, hash rows) is written at run time into an operating system temporary folder or built in memory. The test does not write into `tests/` or `tests/fixtures/`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | `no-file` and `no-repository` (one row each): seven rows with platform values, the line `These are the platform's own values.`, the gac-s10b2b1 notice, no empty organisation column | 3 (T1, T2, T23) | - | - | - | - | green |
| AC1b | No product with a connected repository: platform values, `No repository:` notice, no resolver call | 1 (T3) | - | - | - | - | green |
| AC2 | `unreadable` and `malformed` (one row each): platform values, the line with `Your organisation's file is not in force.`, the notice, and no note, rejections or organisation value | 3 (T4, T5, T23) | - | - | - | - | green |
| AC2b | A resolver that throws and one that returns an unknown state: status 200, platform values, the not-in-force line, no organisation value or `In force:` label; the other outcomes of the 8-M2 bullet | 3 (T6, T7, T8) | - | - | - | - | green |
| AC3 | No state shows `In force: your organisation` | 1 (T9) | - | - | - | The words are asserted absent, so a control with a usable state proves the check can fail | green |
| AC4 | A corrupt platform floors file (not valid JSON, and a value below 3) shows the exact floors fault sentence | 2 (T10, T11) | - | - | - | Real corrupt file written to a temporary folder | green |
| AC5 | A corrupt modes file (not valid JSON, and a missing stage mode) shows the exact modes fault sentence | 2 (T12, T13) | - | - | - | As above | green |
| AC5b | Corrupt modes file and a `no-file` state: every stage mode in the Platform column is `block` | 1 (T14) | - | - | - | - | green |
| AC5c | Corrupt platform file and a usable state: the fault is a `role="alert"` block as well as the settings table | 3 (T15, T16, T17) | - | - | - | - | green |
| AC6 | `NODE_ENV=test`, no wired reader, real resolver: platform values and `Rule files are not read in test mode`; a wired reader double shows the organisation column | 2 (T18, T19), 2 more (T21, T22) for the line's scope and the shared lines | - | - | - | - | green |
| AC7 | `NODE_ENV=test`, reader double serving the raised fixture, real resolver: Your organisation reads 4 and 4 and Platform reads 3 and 3 in the same page | 1 (T20) | - | - | - | - | green |
| AC8 | The visual spec renders the real page body at 320, 767, 768 and 1024 with no server change and asserts AC9 to AC12 at each | - | - | 1 (E1) plus H5 | - | Playwright cannot be run in this planning step, see Coverage gaps | amber |
| AC9 | At 1024 the top edges of the platform and organisation values of one setting differ by at most 2 px | - | - | 1 (E2) | - | CSS-layout-dependent: automated visual spec, see B2 classification | amber |
| AC10 | At 768, 767 and 320 the second value's top is at least the first value's bottom and the left edges differ by at most 2 px | - | - | 2 (E3, E4) | - | CSS-layout-dependent | amber |
| AC11 | No sideways scrolling: whole document at 1024, 768, 767; at 320 the settings block's container and each notice block only | - | - | 2 (E5, E6) | - | CSS-layout-dependent; the 320 scope is an open owner choice | amber |
| AC12 | At all four widths no block level element inside the settings block and the notice blocks has `scrollWidth` greater than `clientWidth` | - | - | 2 (E7, E8) | - | CSS-layout-dependent | amber |
| Rules outside the ACs | Test mode line only for the test-mode state (T21); hash line and CI note kept in the platform-only states (T22); design token check, exact fault strings equal the platform module's, restoration of the platform loader, no server change, spec uses the hooks only | 2 (T21, T22) | - | - | - | - | green |
| NFR | Security (escaped text, no token, tenant scope), accessibility (words, `role="alert"`, no colour-only state), performance (one resolver call and one hash query per page); audit not applicable | - | - | - | - | - | green |

Test counts by kind: 23 unit (T1 to T23, `handleGetGates` on the returned page text and markup), 8 end-to-end (E1 to E8, one Playwright spec, each run at the widths the criterion names), 5 hygiene or regression checks (H1 to H5), 3 NFR tests (N1 to N3). T, E and H numbers are the numbered tests (23 + 8 + 5 = 36); the NFR tests are N1 to N3, so 39 tests in all. The verification script has one manual scenario for the layout (a person looking at the page on a phone sized window), which supplements and never replaces E2 to E8.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | The Your organisation heading or column is still rendered with empty cells for `no-file` | T1, T2 assert the headings are exactly `Setting` and `Platform` and that no `data-gv-value="organisation"` exists |
| AC1 | The line reads `Your organisation's file is not in force.` for `no-file` (the wrong sentence for an absent file) | T1, T2 compare the whole line, and assert the longer sentence is absent |
| AC1 | The platform values are shown wrongly because the row values come from `resolved.settings` (null in some states) instead of `loadPlatformFloors()` | T1 to T5 assert each of the seven platform values against the real files; T4 and T5 give a resolver double with `settings: null` |
| AC1b | A resolver call is made for a tenant with no product with a repository | T3 spy counts zero calls |
| AC2 | The unreadable state shows the colleague's note, rejections or organisation values from a decoy in the double | T4, T5 put decoy text in the double and assert it is absent from the page |
| AC2 | The `Could not read` or malformed notice of gac-s10b2b1 is dropped | T4, T5 assert the notice text produced by the module's own render function is present |
| AC2b | A thrown resolver gives a 500, or an unknown state renders the organisation column | T6, T7, T8 assert status 200, the headings and the absence of `In force:` |
| AC3 | `In force: your organisation` leaks into a non-file state | T9 loops every state; the control row proves the string is the right one to look for |
| AC4 | The floors fault is shown with other words, or not shown for a value below 3 | T10, T11 compare the exact sentence |
| AC4 | The fault appears twice (once from the resolver's notices through gac-s10b2b1 and once from the builder) | T10, T17 count exactly one occurrence |
| AC5 | The modes fault shows when only the floors are corrupt, or the sentence is wrong | T12, T13 compare the exact sentence; T10 asserts the modes sentence is absent when only floors are corrupt |
| AC5b | The corrupt modes file leaves the warn modes of an old cache in the Platform column | T14 calls `resetPlatformCache()` between files and asserts all five rows read `block` |
| AC5c | The fault is only shown in the platform-only states | T15, T16, T17 use a usable state and assert the `role="alert"` block and the organisation column together |
| AC6 | The test mode line is missing or the platform values are not shown | T18 |
| AC6 | The seam is a hard-coded stub: a wired reader double still gives the test mode line | T19 wires the double and asserts the organisation column and the absence of the line |
| AC7 | The organisation column shows the platform value, or the platform column shows the organisation value | T20 compares the two columns in one page (4, 4 against 3, 3) |
| AC8 | The spec loads a start script, a server or the real route, or uses hand built markup | E1 and H5 inspect the spec's own route and builder calls |
| AC9 | The two values stay stacked at 1024 | E2 compares top edges with the 2 px tolerance |
| AC10 | The two values stay side by side at 768 or 767, or the stacked layout begins at 1024 | E3 (320, 767, 768) and E4 (the 1024 control and the 767 and 768 boundary) |
| AC11 | The settings table is wider than the viewport at 320 | E6 on the container and each notice block; E5 at the three larger widths for the document |
| AC12 | A long unbroken hash or key overflows its paragraph or cell | E7 on every block level element, E8 on the long hash and long key page content |
| NFR | Unescaped file text, the token in the page, a second resolver call | N1, N3 |

---

## B2 classification

CLAUDE.md B2 requires every criterion that only a browser rendering CSS layout can verify to be classified at DoR as an automated visual regression test or as a RISK-ACCEPT with a manual smoke script. For this story:

| Criterion | Layout-dependent | Classification | Test |
|-----------|------------------|----------------|------|
| AC1 to AC7 | No: asserted on the returned markup text | Automated unit tests | T1 to T23 |
| AC8 | Names the spec; verified by reading it | Automated (E1, H5) | E1, H5 |
| AC9 | Yes (top edges of two values) | Automated visual spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` | E2 |
| AC10 | Yes (stacked order and left edges) | Automated visual spec | E3, E4 |
| AC11 | Yes (scroll width against client width) | Automated visual spec | E5, E6 |
| AC12 | Yes (element overflow) | Automated visual spec | E7, E8 |

AC9 to AC12 are layout-dependent and are verified by the named automated visual spec. A RISK-ACCEPT in `decisions.md` with a manual smoke script and a post-deployment smoke action item is the only permitted alternative; it is not chosen here and this plan does not write one. Choosing it at DoR would mean E2 to E8 are replaced by a manual script and a `pendingActions` entry, which is a worse position.

Open owner choices, from `reference/gac-s10-group2b-owner-confirmations.md` item E4, carried by this plan with the recommended answer:
1. **The 320 px scope (E4 (a)).** At 320 the no-sideways-scroll check is asserted for the settings block's container and each notice block, not the whole document, because the existing diagrams and legend were never tested at 320. E6 is written that way. If the owner asks for the whole document at 320, E6 gains one assertion and the story also has to fix any overflow of the existing diagrams (a scope increase). E6 asserts and comments the scope so the change is one line.
2. **Geometry assertions against a screenshot comparison (E4 (b)).** B2 names a screenshot comparison; the owner approved geometry assertions (top edges within 2 px, left edges within 2 px, no overflow) at 320, 767, 768 and 1024. E2 to E8 are geometry assertions and no screenshot baseline is stored. If the owner chooses a screenshot comparison, a stored image per width and per operating system is added (the exemplar spec already skips a comparison with no committed baseline for the platform) and E2 to E8 stay as the checks that do not depend on a baseline.

The product selector and the refresh control are not in this spec (item E6 of the same file): the selector's structure at 768 px is the manual review at DoR.

---

## Coverage gaps

No acceptance criterion is left without an automated test. AC9 to AC12 carry the `CSS-layout-dependent` type and are covered by the named Playwright spec.

| Gap | AC | Gap type | Reason | Handling |
|-----|----|----------|--------|----------|
| The Playwright spec cannot be run in this planning step, so E1 to E8 have never run against a built page | AC8 to AC12 | External-dependency (a browser) | This plan is written before the code and the instructions for this step forbid running Playwright | The spec is written at build time and run by the coding agent and CI; E1 to E8 are specified to fail until the page exists. The verification script has a manual layout scenario as a post-merge cross check |
| The page is served through `page.route('**/gates-fixture', ...)` with `renderShell`, not `renderShellWithNav`, so the sidebar product list is not part of the assertions | AC8 to AC12 | Untestable-by-nature (owner decision D5, option A) | There is no server change and no start script | Stated in the story; the structural review of the product selector is manual at DoR |
| The whole document at 320 px | AC11 | CSS-layout-dependent, owner choice | The existing diagrams were never asserted at 320 | E6 asserts the container and the notice blocks only; open owner choice 1 above |
| Screenshot comparison | AC9 to AC12 | CSS-layout-dependent, owner choice | The owner approved geometry assertions | Open owner choice 2 above |
| Fonts: the exemplar aborts the web font requests so a missing network does not change text widths | AC9 to AC12 | External-dependency | Geometry depends on the font used | E1 aborts `fonts.googleapis.com` and `fonts.gstatic.com` as the exemplar does, so the fallback font is used on every machine; the 2 px tolerance covers rounding |
| The real organisation repository and the real database | AC6, AC7 | External-dependency | Not reachable in a plain Node test | The reader and readable doubles stand in; the real adapters are covered in gac-s10b1a and gac-s10b1c2 |
| Behaviour of the test mode line when `NODE_ENV` is not `test` and a double still returns `not-read-test-mode` | AC6 | Untestable-by-nature as written | The story says the line "can appear only when `NODE_ENV` is `test`" but not what the view shows if a double returns that state elsewhere | T21 asserts the line is absent for every other state; the other case is for the story author (see notes, item 3) |
| Which order the fault blocks, notice blocks and settings block come in | AC4, AC5, AC5c | Untestable-by-nature as written | The story does not fix the order of the platform fault blocks relative to the gac-s10b2b1 notice | Tests assert presence, exact text and count only |

---

## Test Data Strategy

**Source:** Mixed: synthetic (resolver result objects, hash rows, corrupt platform files in a temporary folder), the committed fixture `tests/fixtures/gac-s10c-tenant-rules-raised.json`, the real governance files read at test time for the platform values, a fake pool, and mocked external services (the reader and repository readable doubles)
**PCI/sensitivity in scope:** No
**Availability:** Available now except the modules the sibling stories build first (`src/web-ui/modules/gates-settings.js`, `src/web-ui/modules/gates-rule-notices.js`), which build before this story
**Owner:** Self-contained

**Platform values are read, not hard-coded.** Each test that asserts a platform value computes the expected text from the real `governance/platform-floors.json` and `governance/check-modes.json` (parsed with the LF-normalised, BOM-stripped text) so a later change to the platform's own values does not break the tests. At the time of writing they are 3 and 3, and `warn`, `warn`, `warn`, `warn`, `block` for discovery, benefit-metric, definition, test-plan and definition-of-ready.

**Row labels, in order:** `thresholds.acceptanceCriteriaMinimum`, `thresholds.givenWhenThenMinimum`, `modes.discovery`, `modes.benefit-metric`, `modes.definition`, `modes.test-plan`, `modes.definition-of-ready` (the gac-s10c4a exact text list).

**Exact strings used by the tests (copied from the story):**
- Platform only line: `These are the platform's own values.`
- Platform only line, file not in force: `These are the platform's own values. Your organisation's file is not in force.`
- Test mode line: `Rule files are not read in test mode`
- Floors fault: `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.`
- Modes fault: `Platform fault: the platform's own modes file could not be read; every stage is block.`
- Words that must be absent: `In force: your organisation`, `In force: platform`, `In force:`, `Your organisation` (as a heading), `Note from your organisation`, `Rejected`.
- The CI note (gac-s10c4a): `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.`
- The gac-s10b2b1 notices (`Could not read`, `No repository:`, the `no-file` and malformed notices) are never typed into the tests: the tests produce the expected text by calling the render functions of `src/web-ui/modules/gates-rule-notices.js` with the same input, so a wording change in that module moves both sides together. A literal check of the opening words (`Could not read`, `No repository:`) is kept as a floor so a module that returns an empty string cannot pass.

**Resolver doubles** (`deps.resolveTenantRules`), always the thirteen fields of the resolved object as `tenant-rules.js` builds them (`state`, `class`, `reason`, `hash`, `schemaVersion`, `settings`, `floors`, `rejections`, `notRecognised`, `notices`, `note`, `readAt`, `appliedToVerdict`). A helper `resolvedOf(state, over)` fills the defaults (`class: null`, `reason: null`, `hash: 'none'`, `settings: null`, `rejections: []`, `notRecognised: []`, `notices: []`, `note: null`) and merges `over`. A decoy is added to the doubles of the states with no organisation column: `note: 'DECOY-NOTE-CANARY'`, `rejections: [{ setting: 'modes.discovery', given: 'warn', reason: 'DECOY-REJECTION-CANARY' }]`, `settings` with values 9 and 9, so a view that renders them fails.

**Pool and product seam.** A fake pool whose `query(sql, params)` answers the product list and the product repository lookup with one product `{ id: 'p1', repo_provider: 'github', repo_owner: 'acme', repo_name: 'rules' }` for tenant `t1` and with an empty result for the zero-product case (the shape gac-s10b2b1's `listProductsWithRepoForTenant` and the existing `getProductRepoForTenant` use). The session is `{ login: 'alice', tenantId: 't1', accessToken: 'tok-CANARY', userId: '1', role: 'user' }`.

**Hash row seam.** `deps.latestRuleFileHash` returns `{ hash: <64 hexadecimal characters>, recordedAt: '2026-12-19T10:00:00.000Z' }`; only used to prove the hash line is kept in the platform-only states (T22).

**Corrupt platform files** (set and restored by every test that uses them): a temporary folder `os.tmpdir()/gac-s10c4b-<random>/governance/` holding `platform-floors.json` with the text `{ not json`, or `{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":3}`; and a separate temporary file `check-modes.json` holding `{ not json`, or `{"version":1,"stages":{"discovery":"warn","benefit-metric":"warn","definition":"warn","test-plan":"warn"}}` (no `definition-of-ready`). The helper `withCorrupt({ floorsText, modesText }, fn)`:
1. Writes the files.
2. For floors: `setPlatformDir(dir)`. Because `getModesPath()` falls back to `<platformDir>/governance/check-modes.json`, a floors-only corruption also calls `setModesPath(<the real governance/check-modes.json>)` so the modes sentence is not triggered by accident (otherwise the modes file would be missing in the temporary folder and fail closed).
3. For modes: `setModesPath(file)` and the platform folder stays the real one.
4. Calls `resetPlatformCache()` before the page is opened (the loader caches per process).
5. In a `finally`: `setPlatformDir(null)`, `setModesPath(null)`, `resetPlatformCache()`, and removes the temporary folder it created itself (only that folder).

**Real resolver tests (T18 to T20).** `process.env.NODE_ENV = 'test'` is set and restored (the previous value saved first). T18 calls `setReadTenantRulesFile(null)` and `setCheckRepositoryReadable(null)` so no reader is wired. T19 and T20 wire a reader double `{ outcome: 'text', text: <raised fixture text> }` and a readable double `{ outcome: 'readable' }`. All three call `resetRulesCache()` before and the two setters with `null` after, in a `finally`.

**Tests that read committed files tolerate CRLF checkouts.** The governance files, the platform module source (H2) and the spec source (H5) are read with `fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')` (and a leading byte order mark removed) before any comparison, so a Windows checkout passes.

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1, AC1b | Doubles for `no-file`, `no-repository`; the zero-product pool | Synthetic | None | Resolver spy counts calls |
| AC2, AC2b | Doubles for `unreadable`, `malformed` (reason `the file holds a duplicate key`), a throwing function, an unknown state and class | Synthetic | None | Decoy text added |
| AC3 | All of the above plus the raised fixture as the usable control | Synthetic and fixture | None | |
| AC4, AC5, AC5b, AC5c | Corrupt files in a temporary folder; `no-file` double; raised fixture state | Synthetic | None | Set and restored in a `finally` |
| AC6, AC7 | The raised fixture text; reader and readable doubles; the fake pool | Fixture | None | `NODE_ENV` saved and restored |
| AC8 to AC12 | Three pages built in the spec (below) | Synthetic and fixture | None | Rendered with the real render functions |

**The three pages of the spec** (rendered at every width, built by the real functions): page 1 `raised`: `resolved` from `interpretTenantRules(<raised text>, floors, platformModes)` through the exported `buildSettingsView({ resolved, platform, hashRow })` with no notice; page 2 `raised-with-fault`: the same plus the `floors-unreadable` platform fault added to `platform.notices` (the usable plus corrupt case, which gives AC12 a notice block); page 3 `malformed`: `resolved = { state: 'malformed', reason: 'the file holds a duplicate key', settings: null, hash: <64 character test hash> }` with the gac-s10b2b1 notice built by `gates-rule-notices.js` render functions (a hand built `resolved` is acceptable because the builder is the thing under test; gac-s10c4a's tests cover the real resolver output). To make AC12 able to fail, page 2 also gives the hash line a 64 character unbroken hash and the malformed reason a long unbroken word (200 characters) so overflow would be seen if the CSS does not wrap it.

### PCI / sensitivity constraints

None. The canary token `tok-CANARY` is asserted absent from every page (N1).

### Gaps

The Playwright gap above.

---

## Unit Tests

All in `tests/check-gac-s10c4b-gates-states.js`. A helper `get(opts)` builds the request, response double, pool and `deps`, runs `await handleGetGates(req, res, pool, deps)` and returns `{ status, text, spyCalls }` where `text` is the whole response body. A helper `tableOf(text)` reads the settings block (`data-gv="settings"`) and returns the heading texts, the rows (label, platform value, organisation value or null) and the lead line. All tests restore anything they set in a `finally`.

### T1: `no-file` shows the platform values only (AC1, first row)

- **Verifies:** AC1
- **Precondition:** `deps.resolveTenantRules` returns `resolvedOf('no-file')`; one product with a repository; real platform files; resolver spy
- **Action:** `get()`
- **Expected result:** Status 200; the settings block has the headings exactly `Setting` and `Platform`; seven rows with the labels in the order above and the platform values read from the real files; the page contains `These are the platform's own values.` once as the lead line and does not contain `Your organisation's file is not in force.`; the gac-s10b2b1 notice for `no-file` (produced by the module's render function) is present; there is no `data-gv-value="organisation"` and no text `Your organisation` heading; the resolver spy was called once
- **Caught if broken:** An empty organisation column, the wrong sentence, a missing notice, or platform values taken from the null `settings`

### T2: `no-repository` shows the platform values only (AC1, second row)

- **Verifies:** AC1
- **Precondition:** As T1 with `resolvedOf('no-repository')`
- **Expected result:** As T1 with the `no-repository` notice (the module's render function output; the opening words `No repository:` are asserted as a floor); the same headings, seven rows and line
- **Caught if broken:** As T1

### T3: a tenant with no product that has a repository (AC1b)

- **Verifies:** AC1b
- **Precondition:** The fake pool returns no product; a resolver spy
- **Expected result:** Status 200; the platform values; the `No repository:` notice of gac-s10b2b1; the headings `Setting` and `Platform` only; the resolver spy was called zero times; the line is `These are the platform's own values.`
- **Caught if broken:** A resolver call with no product, or a page that is empty

### T4: `unreadable` shows the platform values and says the file is not in force (AC2, first row)

- **Verifies:** AC2
- **Precondition:** `resolvedOf('unreadable', { class: 'fetch-failed', note: 'DECOY-NOTE-CANARY', rejections: [...DECOY...], settings: <9 and 9> })`
- **Expected result:** The platform values only; the line is exactly `These are the platform's own values. Your organisation's file is not in force.`; the `Could not read` notice (the module's output) is present beneath it; the page contains none of `DECOY-NOTE-CANARY`, `DECOY-REJECTION-CANARY`, the heading `Note from your organisation`, the heading `Rejected`, the text `Not recognised` or the numbers 9 and 9 in a value cell
- **Caught if broken:** The note, rejections or organisation values shown for a file that is not in force

### T5: `malformed` shows the platform values and says the file is not in force (AC2, second row)

- **Verifies:** AC2
- **Precondition:** `resolvedOf('malformed', { reason: 'the file holds a duplicate key', hash: <64 hex> , note: 'DECOY-NOTE-CANARY' })`
- **Expected result:** As T4 with the gac-s10b2b1 malformed notice including the reason line `the file holds a duplicate key`; no decoy text
- **Caught if broken:** As T4, or the reason dropped

### T6: a resolver that throws (AC2b, first row)

- **Verifies:** AC2b
- **Precondition:** `deps.resolveTenantRules` throws an `Error('boom CANARY')`
- **Expected result:** Status 200 (not 500); the platform values with the line `These are the platform's own values. Your organisation's file is not in force.`; the `Could not read` notice (shown as `unreadable`); the page does not contain `boom CANARY`, `In force:` or an organisation value
- **Caught if broken:** An uncaught throw, a 500, or the error text leaking into the page

### T7: an unknown state and an unknown class (AC2b, second row)

- **Verifies:** AC2b
- **Precondition:** Two runs: `resolvedOf('mystery-state')` and `resolvedOf('unreadable', { class: 'mystery-class' })`
- **Expected result:** Each run: status 200, platform values, the not-in-force line, the `Could not read` notice, no `In force:` and no organisation column
- **Caught if broken:** A state the view does not know renders the organisation column or an empty page

### T8: the other outcomes the view can still receive (8-M2)

- **Verifies:** AC2b and the "every other outcome" bullet
- **Precondition:** Three runs: `unreadable` with class `product-not-found`; state `tenant-mismatch`; state `no-product`
- **Expected result:** Each run: shown as `unreadable` for the settings block: headings `Setting` and `Platform` only, the line `These are the platform's own values. Your organisation's file is not in force.`, the `Could not read` notice, no organisation value, no `In force:`
- **Caught if broken:** `no-product` mistaken for the test mode or `no-file` display, or the organisation column shown

### T9: no state shows `In force: your organisation` (AC3)

- **Verifies:** AC3
- **Precondition:** Every state of T1 to T8 plus the real `not-read-test-mode` double; and, as a control, the usable raised fixture state (resolver double built by the real `interpretTenantRules`)
- **Expected result:** For every state with no organisation column: the page contains neither `In force: your organisation` nor `In force: platform` nor any `In force:`; for the control: the page contains `In force: your organisation` (the control proves the string is the right one to look for and that the assertion can fail)
- **Caught if broken:** A label that leaks from the usable layout into the other states

### T10: a floors file that is not valid JSON (AC4, first form)

- **Verifies:** AC4
- **Precondition:** `withCorrupt({ floorsText: '{ not json' })` (real modes file kept); state `no-file`
- **Expected result:** The page contains the sentence `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` exactly once (the resolver's own notice list also carries the fault; the view shows it once), in an element with `role="alert"`; the modes sentence is absent; the platform thresholds read 3 and 3
- **Caught if broken:** A different sentence, the fault duplicated, the modes sentence shown for a floors fault

### T11: a floors file holding a value below 3 (AC4, second form)

- **Verifies:** AC4
- **Precondition:** `withCorrupt({ floorsText: '{"acceptanceCriteriaMinimum":2,"givenWhenThenMinimum":3}' })`
- **Expected result:** The same floors sentence once, in a `role="alert"` element; the thresholds read the last resort values 3 and 3 (a value below 3 is refused, so the sibling value is not used either)
- **Caught if broken:** A below-minimum value shown as a platform value

### T12: a modes file that is not valid JSON (AC5, first form)

- **Verifies:** AC5
- **Precondition:** `withCorrupt({ modesText: '{ not json' })`; state `no-file`
- **Expected result:** `Platform fault: the platform's own modes file could not be read; every stage is block.` once, in a `role="alert"` element; the floors sentence is absent
- **Caught if broken:** A wrong sentence, or a missing alert

### T13: a modes file that lacks a mode for a stage (AC5, second form)

- **Verifies:** AC5
- **Precondition:** `withCorrupt` with a modes file that omits `definition-of-ready`
- **Expected result:** The modes sentence once, in a `role="alert"` element
- **Caught if broken:** A partly valid file accepted

### T14: a corrupt modes file with `no-file`: every stage mode reads block (AC5b)

- **Verifies:** AC5b
- **Precondition:** As T12 (`not json` and, in a second run, the file lacking a stage); `resolvedOf('no-file')`; `resetPlatformCache()` called after the real files were loaded once earlier in the process so a stale cache would show `warn`
- **Expected result:** In both runs the five `modes.*` rows have the platform value `block` (read from `data-gv-value="platform"`); the two thresholds are the real platform floors
- **Caught if broken:** The previously cached warn modes shown, or the corrupt file's partial modes shown

### T15: a corrupt floors file with a usable state (AC5c, floors)

- **Verifies:** AC5c
- **Precondition:** `withCorrupt({ floorsText: '{ not json' })`; the resolver double built from the raised fixture with the real `interpretTenantRules` (state `file`)
- **Expected result:** The floors fault is an element with `role="alert"` and the settings table is also shown with the headings `Setting`, `Platform` and `Your organisation`
- **Caught if broken:** The fault shown only in the platform-only states, or the table dropped when a fault exists

### T16: a corrupt modes file with a usable state (AC5c, modes)

- **Verifies:** AC5c
- **Precondition:** As T15 with a corrupt modes file
- **Expected result:** The modes fault `role="alert"` block and the full table are both shown
- **Caught if broken:** As T15

### T17: the faults are shown in every state, once (AC5c, "in every state")

- **Verifies:** the platform faults bullet ("in every state of the view including the usable ones")
- **Precondition:** Both files corrupt together; every state of T1 to T8, the usable state, the zero-product page
- **Expected result:** In each page the two fault sentences each occur exactly once and each is an element with `role="alert"`
- **Caught if broken:** A state with no fault block, or the faults repeated from two sources

### T18: test mode with no reader wired, real resolver (AC6)

- **Verifies:** AC6
- **Precondition:** `NODE_ENV = 'test'`; the real resolver (no `deps.resolveTenantRules`); `setReadTenantRulesFile(null)`, `setCheckRepositoryReadable(null)`, `resetRulesCache()`; the fake pool with one product with an owner and a repository
- **Expected result:** Status 200; the platform values; the line `Rule files are not read in test mode` is shown; the headings are `Setting` and `Platform` only; no organisation value
- **Caught if broken:** A reader error shown instead, or the organisation column shown

### T19: the same page with a wired reader double shows the organisation column (AC6 behavioural check of the seam)

- **Verifies:** AC6 (the parenthetical)
- **Precondition:** As T18 but the reader double `{ outcome: 'text', text: <raised fixture text> }` and the readable double `{ outcome: 'readable' }` wired
- **Expected result:** The headings `Setting`, `Platform` and `Your organisation`; the page does not contain `Rule files are not read in test mode`
- **Caught if broken:** A test mode line shown whatever is wired, which would make T18 pass for the wrong reason

### T20: the raised fixture through the real resolver (AC7)

- **Verifies:** AC7
- **Precondition:** As T19
- **Expected result:** In one page, the `thresholds.acceptanceCriteriaMinimum` and `thresholds.givenWhenThenMinimum` rows have `data-gv-value="organisation"` text `4` and `4` and `data-gv-value="platform"` text `3` and `3` (the platform values read from the real file); the two threshold rows read `In force: your organisation`
- **Caught if broken:** The two columns swapped, or the organisation value copied from the platform

### T21: the test mode line appears only for the test mode state (story, "Test mode line")

- **Verifies:** the rule that the line is that state's wording only
- **Precondition:** Every state of T1 to T8 and the usable state
- **Expected result:** None of the pages contains `Rule files are not read in test mode`; the `not-read-test-mode` double page (T18) contains it once
- **Caught if broken:** The line reused for another state

### T22: the hash line and the CI note stay in the platform-only states (platform values bullet)

- **Verifies:** the statement that the hash line and the CI note of gac-s10c4a are shown as in every state
- **Precondition:** `deps.latestRuleFileHash` returns a row; the states `no-file`, `unreadable`, `malformed`, `no-repository`; and the zero-product page with no hash row
- **Expected result:** Each page contains the CI note exactly once; the product pages contain a `Last recorded hash` line with the hash; the pages of the three states in which a hash comparison is not made (`unreadable`, `no-repository`, `not-read-test-mode`) contain neither `The rule file changed since the last confirmation.` nor `Hash now in force`; the zero-product page has no hash line
- **Caught if broken:** The states with no organisation column dropping the hash line or the note, or showing a false changed notice

### T23: the table keeps seven rows in order in every platform-only state (platform values bullet)

- **Verifies:** AC1, AC2 (the table shape)
- **Precondition:** States `no-file`, `no-repository`, `unreadable`, `malformed`, a throwing resolver, an unknown state, zero products
- **Expected result:** Each page has exactly seven `data-gv-row` elements whose labels are the seven row labels in order, each with one `data-gv-value="platform"` and no `data-gv-value="organisation"`; the column headings are exactly `Setting` and `Platform`; no row carries `In force:`
- **Caught if broken:** A row missing or reordered, a value cell without its hook

---

## Integration Tests

None separate. The unit tests above call the real handler, the real render functions, the real platform loader and (T18 to T20) the real resolver and cache; doubles stand in only at the seams the story names.

---

## End-to-End Tests (Playwright)

All in `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, following the exemplar `tests/e2e/gac-s2-gates-view.spec.js`: `withAuth` from `./fixtures/auth`, `renderShell` and `renderGatesBody` by plain `require`, `page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort())`, `page.route('**/gates-fixture', ...)`, `page.emulateMedia({ colorScheme: 'dark' })`, `page.setViewportSize({ width, height: 1000 })`, `page.goto('/gates-fixture')`. The three pages are built once per run by a helper `pageHtml(name)` (names `raised`, `raised-with-fault`, `malformed`) using the real `interpretTenantRules`, `buildSettingsView({ resolved, platform, hashRow })` from `src/web-ui/modules/gates-settings.js` and the render functions of `src/web-ui/modules/gates-rule-notices.js`; neither the spec nor the route assembles the view by hand. Elements are located only through the hooks `data-gv="settings"`, `data-gv-row`, `data-gv-value="platform"`, `data-gv-value="organisation"`, `role="alert"` and the container `div.gv` (the settings block's nearest ancestor `div.gv`). The spec has a constant `WIDTHS = [320, 767, 768, 1024]` and a constant `TOLERANCE = 2`; every geometry comparison uses `Math.abs(a - b) <= TOLERANCE` or `a >= b - TOLERANCE`. Block level scope is `p, li, td, th, div, h2, h3` inside the settings block and inside each `role="alert"` block. Each test below loops over its widths, and for each width over the pages named, so a failure message names the width and the page.

### E1: the spec renders the real page body at four widths (AC8)

- **Verifies:** AC8
- **Precondition:** The three pages
- **Action:** For each width in `WIDTHS` and each of the three pages, load the page
- **Expected result:** At each of the 12 combinations the page has exactly one `[data-gv="settings"]` block, the page title text `Gates` is visible, pages 1 and 2 have seven `[data-gv-row]` elements and seven `[data-gv-value="organisation"]` elements, page 3 has seven `[data-gv-row]` elements and no organisation values; page 2 has at least one `role="alert"` block whose text is the floors fault sentence; page 3 has at least one `role="alert"` block with the malformed notice text; the real route is never requested (the only request for the page is `/gates-fixture`)
- **Caught if broken:** A page that does not render, a changed width list, or a spec that goes through a server

### E2: values sit on one row at 1024 (AC9)

- **Verifies:** AC9
- **Precondition:** Width 1024; pages `raised` and `raised-with-fault`
- **Expected result:** For every `[data-gv-row]` the `top` of its `[data-gv-value="platform"]` element and the `top` of its `[data-gv-value="organisation"]` element (from `getBoundingClientRect()`) differ by at most 2; and the organisation value's `left` is greater than the platform value's `left` (they are side by side, so the test cannot pass with both stacked at the same height by accident)
- **Caught if broken:** A layout that stays stacked at 1024, or one that misaligns the two values

### E3: values are stacked at 768, 767 and 320 (AC10)

- **Verifies:** AC10
- **Precondition:** Widths 768, 767 and 320; pages `raised` and `raised-with-fault`
- **Expected result:** For every row, the organisation value's `top` is at least the platform value's `bottom` minus 2 (it starts below the first) and the two `left` edges differ by at most 2 (stacked inside the same setting block, not offset sideways)
- **Caught if broken:** The side by side layout kept at the boundary, or the breakpoint set at 769 or 767 instead of 768

### E4: the layout switches between 767/768 and 1024 (AC8, AC10 control)

- **Verifies:** AC8 ("the widths 767 and 768 straddle the 768px rule of `DESIGN.md`, so the one row layout is asserted at 1024 and the stacked layout at 768 and below") and keeps E2 and E3 honest
- **Precondition:** Page `raised`; widths 767, 768, 1024
- **Expected result:** The first row's two value tops differ by more than 2 at 767 and at 768 and differ by at most 2 at 1024; the text labels `Platform:` and `Your organisation:` of each stacked row are in the page text at 767 and 768 (visible) and exist in the markup, visually hidden, at 1024
- **Caught if broken:** A control that passes with the same result at every width

### E5: no sideways scrolling of the document at 1024, 768 and 767 (AC11, first part)

- **Verifies:** AC11
- **Precondition:** Widths 1024, 768, 767; all three pages
- **Expected result:** `document.documentElement.scrollWidth <= document.documentElement.clientWidth` and `document.body.scrollWidth <= document.documentElement.clientWidth` (the `noSidewaysScroll` helper of the exemplar)
- **Caught if broken:** A wide table that pushes the page sideways

### E6: at 320 the settings block's container and each notice block do not scroll sideways (AC11, second part)

- **Verifies:** AC11 at 320
- **Precondition:** Width 320; all three pages
- **Expected result:** The `div.gv` container of the settings block, and each `role="alert"` block, satisfy `scrollWidth <= clientWidth`; at least one container and (on pages 2 and 3) at least one notice block are counted, so the loop cannot pass with nothing to check. The test does not assert the whole document at 320 and says so in a comment (the pre-existing diagrams were never asserted at 320; asserting the whole document at 320 is a separate later item and an open owner choice)
- **Caught if broken:** An overflow of the new blocks at the narrowest width

### E7: no block level element overflows (AC12)

- **Verifies:** AC12
- **Precondition:** Widths 320, 767, 768 and 1024; all three pages
- **Expected result:** Every `p`, `li`, `td`, `th`, `div`, `h2` and `h3` inside `[data-gv="settings"]` and inside each `role="alert"` block has `scrollWidth <= clientWidth`; the count of elements checked per page and width is at least 10 (a non-vacuous floor), printed in the failure message
- **Caught if broken:** An unbroken hash, key or reason running out of its box

### E8: long unbroken text wraps inside its box (AC12, hard case)

- **Verifies:** AC12
- **Precondition:** Widths 320 and 767; page `raised-with-fault` with the 64 character hash in the hash line and page `malformed` with the 200 character unbroken word in the reason
- **Expected result:** The paragraph holding the 64 character hash and the notice holding the 200 character word each have `scrollWidth <= clientWidth` and a right edge no greater than the viewport width plus 2
- **Caught if broken:** A missing `overflow-wrap` rule, which E7 on short text would not see

---

## Hygiene and Regression Tests

### H1: the design token check (hasDesignSystemTrack is true)

- **Verifies:** the Architecture Constraints design bullet and the CLAUDE.md `H-DESIGN` hard block
- **Action:** Run `node scripts/check-design-tokens.js <file>` as a child process for each changed file that holds CSS or markup styling: `src/web-ui/routes/gates.js` and `src/web-ui/modules/gates-settings.js` (and any other file the build changes that holds styles); at build time the list is the output of the changed file list, with each file's check printed
- **Expected result:** Exit code 0 for each file; the test prints the command and the exit code. A file that does not exist yet is a failure, not a skip
- **Caught if broken:** A hard-coded colour, a pixel size that is not a token, a hex value in the new CSS

### H2: the fault sentences equal the platform module's constants

- **Verifies:** the Platform faults bullet ("the strings equal `'Platform fault: ' + FLOORS_UNREADABLE/MODES_UNREADABLE + '.'` in `src/enforcement/platform-floors.js`")
- **Action:** Read `src/enforcement/platform-floors.js` (CRLF normalised to LF), extract the two string constants with a regular expression, build `'Platform fault: ' + constant + '.'`, and compare with the two literal sentences the tests T10 and T12 expect
- **Expected result:** Both equal; at least one match is found for each constant (so a renamed constant fails the test and does not pass vacuously)
- **Caught if broken:** The platform module's wording changes and the view or tests keep the old sentence

### H3: the platform loader and the environment are restored after the corrupt file tests

- **Verifies:** the corrupt platform file set-and-restore pattern (7-M5)
- **Action:** At the end of the file, after every `withCorrupt` test has run, call `resetPlatformCache()` and `loadPlatformFloors()` with no override
- **Expected result:** `notices` is an empty list, the floors are the real values from `governance/platform-floors.json`, the modes equal the real `governance/check-modes.json`, `getModesPath()` ends with `governance/check-modes.json` (so `setModesPath(null)` took effect), and `process.env.NODE_ENV` has the value it had when the file started
- **Caught if broken:** A test that forgets its `finally`, which would contaminate every file that runs later in the same process (and each other test in this file)

### H4: the unit file does not need the shared journey fixture, and touches nothing outside its own folder

- **Verifies:** the Category F rule does not apply (the file does not require `src/web-ui/routes/journey.js`) and the temporary folder rule
- **Action:** Read the unit test file's own source (CRLF normalised) and assert it contains no `require` of `journey.js`; run `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c4b-gates-states.js` and expect exit code 0; also assert the only paths the file writes are under `os.tmpdir()`
- **Expected result:** No `journey.js` require; exit code 0; no write outside the temporary folder
- **Caught if broken:** A later edit that adds a hand-rolled journey request, or that writes into `tests/` or `governance/`

### H5: the spec uses only the hooks, the fixed widths and the tolerance, and changes no server file

- **Verifies:** AC8 and the Hooks bullet (7-M1); "no server change and no start script"
- **Action:** Read `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (CRLF normalised) and assert: the widths constant is exactly `[320, 767, 768, 1024]`; the constant `TOLERANCE` is 2; the only `page.goto` argument is `/gates-fixture`; `page.route('**/gates-fixture'` is present; the spec requires `renderShell` and `renderGatesBody`, `buildSettingsView` and the render functions of `gates-rule-notices.js`; it does not require `server.js` or `playwright.config.js`; every selector string in it is one of `[data-gv="settings"]`, `[data-gv-row]`, `[data-gv-value="platform"]`, `[data-gv-value="organisation"]`, `[role="alert"]`, `div.gv` and the block level tag names; and the file contains no `toHaveScreenshot` (the owner approved geometry assertions)
- **Expected result:** All hold. Playwright is not run by this test; it reads text only
- **Caught if broken:** A spec that drifts to class selectors that change with the CSS, to a live server, or to a different width list

---

## NFR Tests

### N1: security: escaped text, no token, tenant scope

- **NFR addressed:** Security (MC-SEC-01 mandatory security constraint on unsanitised text; escaped output; tenant isolation; no token and no file text in the page)
- **Measurement method:** Run the `malformed` double with the reason `<script>alert(1)</script>"x"` and the session token `tok-CANARY`, and a `file` double whose `note` is `<img src=x onerror=1>`; scan the whole page text
- **Pass threshold:** The raw `<script>`, `<img` and `onerror=1` strings are absent and their escaped forms are present; `tok-CANARY` and the rule file text are absent; the resolver spy's input holds `sessionTenantId` equal to the session's tenant (`t1`), the viewer's own token and login, and no other tenant's id
- **Tool:** Node assert

### N2: accessibility: words, alerts, no colour-only state

- **NFR addressed:** Accessibility (notices are `role="alert"` blocks with their words; no colour-only state)
- **Measurement method:** For the platform-only pages and the fault pages read the markup
- **Pass threshold:** Every notice and fault element is `role="alert"` and its text starts with a readable word (`Platform fault:`, `Could not read`, `No repository:`); each setting row's platform value is text, the column headings are `<th scope="col">` text, and a value's meaning never depends on a colour class alone (every state class sits beside text). A real screen reader run is not part of this test, as in gac-s10c4a AC13
- **Tool:** Node assert on markup

### N3: performance: no addition beyond gac-s10c4a

- **NFR addressed:** Performance (no addition beyond gac-s10c4a)
- **Measurement method:** Count calls in one page view with spies: the resolver double, `deps.loadPlatformFloors`, `deps.latestRuleFileHash`
- **Pass threshold:** The resolver is called once per page (zero when the tenant has no product with a repository, T3); the hash query is called at most once; `loadPlatformFloors` results are not computed more than the page needs (at most one call from the view; the cache of the platform module is in front of the files). No timing is asserted
- **Tool:** Node assert

Audit: not applicable (display only), so no test.

---

## Out of Scope for This Test Plan

- The settings table, the rejections, the hash line, the CI note and the notices for the usable states, and the state notices and refresh control (gac-s10c4a, gac-s10b2b1, gac-s10b2b2), apart from the places T9, T15 to T17, T20 and T22 use them to prove this story's states do not damage them.
- Applying settings to verdicts, the file's own text (gac-s19), editing (gac-s11, gac-s12).
- Any change to `server.js`, the Playwright configuration or the shared test server (owner decision D5, option A).
- The product selector and the refresh control layout (item E6 of the owner confirmations file).
- The sidebar product list (the fixture page uses `renderShell`).

---

## Criteria that need a story edit

No criterion is untestable. Notes for the story author, the reviewer and DoR:

1. **Fault shown twice (AC4, AC5, AC5c).** `resolveTenantRules` returns `notices: platform.notices.concat(...)`, so the `floors-unreadable` and `modes-unreadable` notices also arrive through `resolved.notices`, and the story has the builder show them from `loadPlatformFloors().notices`. If gac-s10b2b1's notice module also renders `resolved.notices`, each fault would appear twice. T10, T11, T12 and T17 assert exactly one occurrence. Suggested edit: one sentence saying which of the two sources renders the fault block.
2. **The corrupt floors file also corrupts the modes file path (test hygiene).** `setPlatformDir(dir)` moves the default modes path to `<dir>/governance/check-modes.json`, which does not exist in a temporary folder, so a floors-only corruption would also raise the modes fault unless `setModesPath` points at the real file. The test plan handles it in `withCorrupt`. The story's description ("set with `setPlatformDir`") is correct but incomplete; suggested edit: add "and `setModesPath` to the real modes file for the floors criteria".
3. **The test mode line outside `NODE_ENV=test` (AC6).** The story says the line "can appear only when `NODE_ENV` is `test`" but not what the view shows if a double returns `not-read-test-mode` in another environment. Suggested edit: say it is shown as `unreadable` (the unknown state rule), and one test is added.
4. **AC3 wording.** "Given each of the states above" includes the usable `file` state if read literally, which does show `In force: your organisation`. T9 reads it as the states with no organisation column (and uses the `file` state as the control). Suggested edit: "each state with no organisation column".
5. **AC6 and AC7 reach `handleGetGates` through a product list seam.** The story names the fake pool answering `listProductsWithRepoForTenant` and `getProductRepoForTenant`, but `listProductsWithRepoForTenant` is built by gac-s10b2b1 and is not in the code today; the pool answer shape in the Test Data Strategy follows the existing `getProductRepoForTenant` row shape and must be checked against the built function at build time.
6. **AC11 at 320 and AC8 widths.** The owner choices under "B2 classification" are carried with the recommended answers; no story edit is needed unless the owner chooses otherwise.

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Playwright not run in this step | Planning step cannot run a browser | E1 to E8 written to fail until built; manual layout scenario in the verification script |
| Geometry depends on fonts | Fallback font on each machine | Web fonts aborted as in the exemplar; 2 px tolerance |
| Cached platform values contaminating later tests | `loadPlatformFloors` caches per process | `resetPlatformCache()` in every `finally`; H3 proves the restoration |
| Windows line endings | A committed file read on Windows may carry CRLF | Every test that reads a committed file (the governance files, H2, H4, H5) normalises CRLF to LF first |
| Real corrupt file reaching later tests | A thrown test could leave the override set | `finally` blocks and H3; temporary folder removed only if the test created it |
| Spec drifting from what the route renders | The spec builds the view through the exported builder | The builder is the one function the route calls (gac-s10c4a); H5 requires the spec to call it |
