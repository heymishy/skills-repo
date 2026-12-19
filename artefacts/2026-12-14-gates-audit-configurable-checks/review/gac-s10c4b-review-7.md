# Review Report: gac-s10c4b (gates view without an organisation column, platform faults, and four widths) — Run 7

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c4b.md`
**Date:** 2026-12-19
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F, G, H — N/A (no journey, skills or journeys route test file in scope)
**Numbering:** run 7, after the repair of the story from run 6 (`review/gac-s10c4b-review-6.md`) and owner decisions D5 (option A) and D6 (`reference/gac-s10-group2-owner-confirmations.md`). Checked against merged code on this branch: `tests/e2e/gac-s2-gates-view.spec.js`, `playwright.config.js`, `src/enforcement/platform-floors.js`, `src/web-ui/routes/gates.js`, `src/web-ui/modules/tenant-rules.js`, `tenant-rules-cache.js`, `adapters/tenant-rules-reader.js`, `governance/check-modes.json`. The siblings gac-s10c4a, gac-s10b2b1 and gac-s10b2b2 are not built and are treated as written.
**Outcome:** PASS with MEDIUM findings to resolve or acknowledge (0 HIGH, 6 MEDIUM, 6 LOW)

## Review diff against run 6

| Run 6 finding | Status in run 7 |
|---|---|
| 6-H1 seam infeasible | Resolved. Option A is feasible with no server change (verified below). Residual detail in 7-M1, 7-M2, 7-M3. |
| 6-M1 layout criteria off by one | Resolved: AC9 to AC12 are exactly the layout-dependent criteria and the spec is named. See 7-L4 for the wording of CLAUDE.md B2. |
| 6-M2 untestable AC11, AC12 | Mostly resolved (tolerance, widths, block level scope). One conditional remains at 320 pixels (7-M4). |
| 6-M3 no exact words | Resolved for the two lines; the rows shown in these states are still undefined (7-M6). |
| 6-M4 wrong module, corrupt undefined | Resolved. The notice strings equal `'Platform fault: ' + FLOORS_UNREADABLE/MODES_UNREADABLE + '.'` in `platform-floors.js`. "Corrupt" is a subset of what the loader treats as unreadable (7-L6). |
| 6-M5, 6-M6, 6-M7, 6-L1, 6-L3, 6-L4 | Resolved (AC2, AC1b, test mode bullet, DoR check, AC5b, AC5c). |

## Verification against merged code

- The precedent is real. `gac-s2-gates-view.spec.js` `openFixture` builds `renderShell({ ..., bodyContent: renderGatesBody(buildPicture(fixtureList())) })`, serves it with `page.route('**/gates-fixture', ...)` and loads modules with plain `require` (CommonJS). A spec can do this without a server change: `playwright.config.js` still starts the shared `node src/web-ui/server.js` (NODE_ENV test), which the spec uses only as the origin the intercepted URL resolves against. Note the precedent uses `renderShell`, not `renderShellWithNav`, so the sidebar product list is absent in the fixture (7-L5).
- `renderGatesBody(picture, view)` exists with a `view` argument today and has no `settings` field; gac-s10c4a adds it. So the spec depends on gac-s10c4a's render function being merged first, which the Upstream line states.
- The platform notice strings, `setPlatformDir`, `setModesPath` and `resetPlatformCache` all exist and are exported. `FLOORS_UNREADABLE` and `MODES_UNREADABLE` are not exported, so a test asserts the literal strings (as the story does). The loader returns `{ floors, platformModes, notices }` with `notices` of kind `floors-unreadable` and `modes-unreadable`, each with the bare text without the `Platform fault: ` prefix and without the final full stop; the view adds both.
- Corrupt, as built: floors file not valid JSON, or not a whole number from 3 to 20 for either value, or an array or non-object; modes file missing, not valid JSON, no `stages` object, or a stage whose value is not `warn` or `block`. The story's two definitions are subsets and are fine as test inputs.
- `governance/check-modes.json` says discovery, benefit-metric, definition and test-plan are `warn` and definition-of-ready is `block`, so AC5b ("every stage mode shown as `block`") differs observably from the healthy platform.
- Resolver states: `not-read-test-mode` (NODE_ENV test and `reader.isReaderWired()` false) is decided first, before any product lookup, and carries platform `settings`. `unreadable` and `malformed` have `settings: null`, so platform values must come from `loadPlatformFloors()` as the story says. `no-file` and `no-repository` carry platform `settings`.
- The unit seam for AC6 and AC7 is real: `setReadTenantRulesFile`, `setCheckRepositoryReadable` and `isReaderWired` are in `adapters/tenant-rules-reader.js`; `resetRulesCache` and `setClock` are exported by `tenant-rules-cache.js`; the cache calls both `ctx.reader.checkRepositoryReadable` and `ctx.reader.readTenantRulesFile`. A reader double must return `{ outcome: 'text', text }` and a check double `{ outcome: 'readable' }`. The resolver finds the product through `getProductRepoForTenant(pool, tenantId, productId)`, which calls `pool.query` and reads `rows[0]` with `repo_provider`, `repo_owner`, `repo_name`, so a small fake pool is enough.
- Nothing in the story requires a change to `server.js` or `playwright.config.js`. The Out of Scope and Touchpoints say so. PUBLIC repository wording: no personal name, private repository name, token or internal host appears in the story. Prose paragraphs are single lines.

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[7-M1]** C, D — The visual spec has no stable hooks and its page content is not stated. AC9 to AC12 refer to "the platform and organisation values of one setting", "the second value", "the settings block", "the settings block's container" and "the notice blocks", but neither this story nor gac-s10c4a names a class, attribute or id for any of them (c4a only fixes the table, the `<th scope="col">` headings and the label spans). A test plan cannot be written without inventing selectors, and AC12 asserts over "notice blocks" while the raised fixture is a usable state that renders none unless a platform fault or state notice is in the page.
  Fix: add to Architecture Constraints, and ask gac-s10c4a to carry the same markup assertion in its AC13: "The visual spec locates elements only by these hooks, set by gac-s10c4a: `data-gv="settings"` on the settings block, `data-gv-row` on each setting row, `data-gv-value="platform"` and `data-gv-value="organisation"` on the two values of a row, and `role="alert"` for notice blocks. The settings block's container is its nearest ancestor `div.gv`. The spec renders three pages at each width: the raised fixture with no notice (AC9, AC10), the raised fixture with the `floors-unreadable` platform fault added (the usable plus corrupt case of AC5c, which gives AC12 a notice block), and a `malformed` state page (AC12 for the gac-s10b2b1 notice with the reason line)."
- **[7-M2]** C, E — The spec builds `view.settings` by hand ("from the raised fixture by the real `interpretTenantRules`") while the route builds it from a resolver result, the platform loader and the hash row. Two builders will drift, and the visual test would then pass on a view the route never produces. gac-s10c4a says only "its data goes in a new `view.settings` field" and does not define the shape, so the states of this story (no organisation column, platform fault, test mode line) have no defined fields either.
  Fix: replace the first sentence of the test seam bullet with: "The visual spec renders the page body with `renderShell` and `renderGatesBody`, and builds `view.settings` with the same exported builder `buildSettingsView({ resolved, platform, hashRow })` of `src/web-ui/modules/gates-settings.js` (defined in gac-s10c4a, extended here for the states with no organisation column) that `handleGetGates` calls; `resolved` is the result of `resolveTenantRules`-shaped data built from `gac-s10c-tenant-rules-raised.json` by the real `interpretTenantRules`. Neither the spec nor the route assembles the view by hand." Name the builder in the Touchpoints and in gac-s10c4a.
- **[7-M3]** C — The AC6 and AC7 seam is real but under-specified, and AC6 as written cannot be reached by the obvious test. gac-s10b2b1 shows the `No repository:` notice with no resolver call for a tenant with no product that has a connected repository, so a handler test with an empty fake pool never reaches `not-read-test-mode`. The tests also depend on process state: `NODE_ENV`, the wired reader (module level) and the cache.
  Fix: add to AC6 and AC7 "(a unit test of `handleGetGates` with the real resolver, a fake pool that answers `listProductsWithRepoForTenant` and `getProductRepoForTenant` with one product that has an owner and a repository, `process.env.NODE_ENV = 'test'` set and restored; AC6 first calls `setReadTenantRulesFile(null)` and `setCheckRepositoryReadable(null)` so no reader is wired; AC7 wires a reader double returning `{ outcome: 'text', text: <the raised fixture text> }` and a readable double returning `{ outcome: 'readable' }`; both call `resetRulesCache()` before and the two setters with `null` after)". AC7's assertion should be behavioural, not a wiring check (CLAUDE.md injectable adapter rule): the Your organisation column reads 4 and 4 and the Platform column reads 3 and 3 in the same page.
- **[7-M4]** C — AC11 and the 320 pixel sentence of the B2 bullet are conditional: "if the pre-existing content (diagrams, legend) overflows there, the criterion is limited to the settings block and its container, and that is stated in the test". A test cannot decide this at run time without becoming a test that passes either way, and gac-s2 has never asserted 320 (it asserts 390 and 1099 only), so the outcome is unknown today.
  Fix (owner decision at DoR, recommendation first): AC11 "at 1024, 768 and 767 pixels `documentElement.scrollWidth` and `body.scrollWidth` are not greater than `clientWidth`; at 320 pixels the same is asserted for the settings block's container and for each notice block, not for the whole document, because the pre-existing diagrams were never asserted at 320; the whole document at 320 is a separate later item." The alternative (assert the whole document at 320 and fix any overflow of the existing diagram and legend in this story) enlarges scope and needs the owner to say so.
- **[7-M5]** C — The verification layer of AC1 to AC5c is not stated. They say "When the view is opened", and gac-s10c4b has one unit file and one browser spec; a reader can take them as browser criteria. Also AC4 to AC5c need a corrupt platform file, which is set with `setPlatformDir(tempDir)` and `setModesPath(tempFile)` and must be undone (`setPlatformDir(null)`, `setModesPath(null)`; both clear the cache) or every later test in the process sees the fault. AC5b does not say in which state the modes are read.
  Fix: add after the Test seam bullet: "AC1 to AC7 are asserted by unit tests of `handleGetGates` in `tests/check-gac-s10c4b-gates-states.js` on the returned page text and markup (a fake pool, `deps.resolveTenantRules` doubles for the states and the real resolver for AC6 and AC7). AC4 to AC5c write a corrupt file into a temporary directory, set it with `setPlatformDir` or `setModesPath`, and restore both and call `resetPlatformCache()` in a `finally`. AC9 to AC12 are asserted only by the browser spec." Change AC5b to "Given the same corrupt modes file and a `no-file` state, When the view is opened, Then every stage mode in the Platform column is shown as `block`."
- **[7-M6]** C — "Platform values only" in AC1, AC1b and AC2 has no defined content. The story fixes the two lines and the column heading but not whether the table keeps its seven rows (two thresholds, five stage modes), whether the `In force: platform` label shows, or whether the hash line and the CI note show. gac-s10c4a AC14 puts the CI note in every state and its Architecture Constraints put the hash line in every state, so these are inherited, but a reader of this story alone cannot tell and AC3 only asserts the negative.
  Fix: add after the platform values bullet: "In these states the table keeps the same seven rows in the same order with the headings `Setting` and `Platform` only; no row carries `In force: your organisation` or `In force: platform` (there is nothing to compare); the hash line and the continuous integration note of gac-s10c4a are shown as in every state." and add to AC1 "Then the table has the seven rows with the platform value of each".

## LOW findings — note for retrospective

- **[7-L1]** C — AC6 does not say whether the line `These are the platform's own values.` is also shown in test mode. Recommended (an owner decision at DoR if disputed): shown in addition, since it is true there; then AC6 reads "...shows the platform values, the line `These are the platform's own values.` and the line `Rule files are not read in test mode`".
- **[7-L2]** D — Abbreviations at first use: `AC9 to AC12` appears before any expansion of AC (Acceptance Criterion), `D5` and `D6` (owner decisions 5 and 6 in `reference/gac-s10-group2-owner-confirmations.md`) and the run finding codes in "Review findings answered" (6-H1 and so on) are bare. Expand on first use per the artefact standard; `B2`, `DoR`, `ADR-013` and `MC-SEC-01` are already expanded.
- **[7-L3]** C — AC8 says the spec "asserts AC9 to AC12 at each" of the four widths, but AC9 is asserted at 1024 only and AC10 at 768, 767 and 320. Reword: "asserts each of AC9 to AC12 at the widths that criterion names".
- **[7-L4]** C — CLAUDE.md B2 names the automated option as "Playwright screenshot comparison". Decision D6 approved geometry assertions at four widths with a 2 pixel tolerance, which is what the story specifies; it is not a screenshot comparison. Record at DoR that the geometry spec is the approved automated visual test (optionally add one screenshot as the precedent does), so B2 is satisfied on the record.
- **[7-L5]** D — State that the spec renders with `renderShell` (as the precedent does) while the route uses `renderShellWithNav`, so the sidebar product list is not part of the visual assertions; the shell's own 768px breakpoint is the same.
- **[7-L6]** D — "Corrupt" is a subset of what the loader treats as unreadable (7 above): add "(the loader also treats a value above 20, a value that is not a whole number, a missing value, a missing modes file and a mode other than `warn` or `block` the same way; the criteria test the two cases named)". The view should show a platform fault notice by notice kind (`floors-unreadable`, `modes-unreadable`) from `loadPlatformFloors().notices`, in every state including the zero-product state that has no resolver call, so the same function supplies the fault in all states; the resolver's own `notices` also hold interpretation notices that this view must not label as a platform fault.

## Checks answered

- **AC testability.** Tolerance 2 pixels (AC9, AC10), widths 320, 767, 768 and 1024 (AC8 to AC12; the 767 and 768 pair straddles `DESIGN.md`'s `max-width: 768px` and matches stacked at 768 and below), block level scope in AC12 (`p`, `li`, `td`, `th`, `div`, `h2`, `h3`) are testable as written. Gaps are the hooks (7-M1), the 320 conditional (7-M4) and the notice pages (7-M1).
- **B2 classification.** Layout-dependent criteria are exactly AC9 to AC12. AC1 to AC8 assert text and markup and need no classification. The automated visual test is named; the RISK-ACCEPT alternative is stated. See 7-L4.
- **No server change.** Confirmed feasible and required by nothing in the story. `server.js`, `playwright.config.js` and the shared test server are excluded in Out of Scope and Touchpoints.
- **Touchpoints.** `renderGatesBody` and `handleGetGates` (`routes/gates.js`), `modules/gates-settings.js` (gac-s10c4a), the unit file and the spec: right. Add the builder (7-M2).
- **Anything beyond approved decisions.** Beyond D5 and D6: the test mode line wording `Rule files are not read in test mode` and the platform values lines were already in the run 6 fix (owner decisions A to D approved "every recommendation"); not approved explicitly and flagged for the owner at DoR: the 320 pixel scope (7-M4), whether the test mode also shows the platform's-own-values line (7-L1), and the geometry spec in place of a screenshot comparison (7-L4).

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 4 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS (7-M1, 7-M3, 7-M4, 7-M5, 7-M6) |
| Completeness | 3 | PASS (7-M1, 7-M2, 7-M6) |
| Architecture compliance | 4 | PASS (ADR-013: the view displays what the shared package returned; `hasDesignSystemTrack: true` is correct; CSS tokens only; structural compliance is manual review at DoR) |

Categories F, G, H: N/A.

## Sizing

Fourteen criteria (AC1, AC1b, AC2 to AC5, AC5b, AC5c, AC6 to AC12), rating 2 with no server change: right. Small once 7-M1 to 7-M3 are in the story.

## Readiness for /test-plan

Ready once the six MEDIUM findings are applied or acknowledged in `decisions.md`; none needs new code knowledge. 7-M1 and 7-M2 also touch gac-s10c4a (markup hooks, the shared builder) and should be applied to both stories together; 7-M4 needs the owner's choice at DoR.

## Summary

0 HIGH, 6 MEDIUM, 6 LOW. **Outcome:** PASS (AC quality scores 3).
