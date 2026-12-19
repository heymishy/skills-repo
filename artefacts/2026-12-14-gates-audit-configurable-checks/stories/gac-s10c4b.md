## Story: Show the gates view when there is no organisation column, when a platform file is faulty, and at four widths

**Story ID:** gac-s10c4b
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see the right thing on the gates view when my organisation has no usable file or the platform's own files are faulty, and see it laid out properly on a phone**,
So that **the view never shows an empty column or a silent fault, and the side by side layout holds at every width**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 5 (tenants use the configurability)
**How:** It covers the states of the view that have no organisation column, the platform fault notices, the test mode line, and the layout-dependent criteria with an automated visual test.

## Architecture Constraints

- **Repaired 2026-12-19 after run 6 and the owner decisions D5 (option A) and D6** (`reference/gac-s10-group2-owner-confirmations.md`). It is released together with gac-s10c4a. ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): the view shows what the shared package returned. Design system: `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav`. New CSS uses the design tokens only and `node scripts/check-design-tokens.js` is run on each changed file. Structural compliance of the side by side pattern is the platform owner's manual review against `DESIGN.md` at definition of ready (DoR).
- **The layout-dependent criteria are classified now (CLAUDE.md B2: every criterion that only a browser rendering CSS layout can verify is classified at DoR).** AC9 to AC12 are layout-dependent and are verified by an automated visual test `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright) at widths 320, 767, 768 and 1024 with a 2 pixel tolerance, scoped to block level elements. The only permitted alternative is a RISK-ACCEPT in `decisions.md` with a manual smoke script and a post-deployment smoke action item, chosen at DoR and recorded under the category RISK-ACCEPT. 320 pixels was never asserted on this page before, so at 320 AC11 is limited to the settings block's container and the notice blocks, as the criterion states.
- **The test seam (D5, option A).** There is no server change and no start script. The visual spec follows the precedent of `tests/e2e/gac-s2-gates-view.spec.js`: it renders the page body with `renderShell` and `renderGatesBody` and serves it through `page.route('**/gates-fixture', ...)`, loading modules with plain `require`. It builds `view.notices` with the render functions of `src/web-ui/modules/gates-rule-notices.js` (gac-s10b2b1, the same module the route uses) and `view.settings` with the same exported builder `buildSettingsView({ resolved, platform, hashRow })` of `src/web-ui/modules/gates-settings.js` (defined in gac-s10c4a, extended here for the states with no organisation column) that `handleGetGates` calls; `resolved` is built from `gac-s10c-tenant-rules-raised.json` by the real `interpretTenantRules`. Neither the spec nor the route assembles the view by hand. The builder's contract is the one stated in gac-s10c4a ("The builder's contract"); for the spec's page 3 the `resolved` value is `{ state: 'malformed', reason: 'the file holds a duplicate key', settings: null, hash: <a 64 character test hash> }` (hand built here is acceptable because the builder is the thing under test, and gac-s10c4a's unit tests cover the real resolver output). The precedent uses `renderShell`, not `renderShellWithNav`, so the sidebar product list is not part of the assertions.
- **Where each criterion is verified (7-M5).** AC1 to AC7 are asserted by unit tests of `handleGetGates` in `tests/check-gac-s10c4b-gates-states.js` on the returned page text and markup (a fake pool, `deps.resolveTenantRules` doubles for the states, and the real resolver for AC6 and AC7). AC4 to AC5c write a corrupt file into a temporary directory, set it with `setPlatformDir` or `setModesPath`, and restore both (`setPlatformDir(null)`, `setModesPath(null)`) and call `resetPlatformCache()` in a `finally`. AC8 to AC12 are asserted only by the browser spec. AC6 and AC7 are unit tests of the real resolver with a fake pool that answers `listProductsWithRepoForTenant` and `getProductRepoForTenant` with one product that has an owner and a repository, `process.env.NODE_ENV = 'test'` set and restored; AC6 first calls `setReadTenantRulesFile(null)` and `setCheckRepositoryReadable(null)` so no reader is wired; AC7 wires a reader double returning `{ outcome: 'text', text: <the raised fixture text> }` and a readable double returning `{ outcome: 'readable' }`; both call `resetRulesCache()` before and the two setters with `null` after.
- **Hooks the spec uses (7-M1).** The spec locates elements only by the hooks set by gac-s10c4a (`data-gv="settings"`, `data-gv-row`, `data-gv-value="platform"` and `data-gv-value="organisation"`, `role="alert"`, the container `div.gv`). It renders three pages at each width: the raised fixture with no notice (AC9, AC10), the raised fixture with the `floors-unreadable` platform fault added (the usable plus corrupt case of AC5c, which gives AC12 a notice block), and a `malformed` state page (AC12 for the gac-s10b2b1 notice with the reason line).
- **Every other outcome the view can still receive (8-M2).** A thrown resolver, an unknown state or class, `product-not-found`, `tenant-mismatch` and `no-product` are all shown as `unreadable` for the settings block: the table has the headings `Setting` and `Platform` only, with the line `These are the platform's own values. Your organisation's file is not in force.`, beneath the gac-s10b2b1 `Could not read` notice. The view never renders the organisation column without a resolver result in state `file`.
- **Platform values.** They come from `loadPlatformFloors()` (gac-s10a2; `{ floors, platformModes, notices }`), because in `unreadable` and `malformed` the resolver's `settings` is `null`. The table has one value column headed `Platform`; for `unreadable` and `malformed` a line above it reads `These are the platform's own values. Your organisation's file is not in force.`; for `no-file` and `no-repository` the line reads `These are the platform's own values.` In these states the table keeps the same seven rows in the same order with the headings `Setting` and `Platform` only; no row carries `In force: your organisation` or `In force: platform` (there is nothing to compare); the hash line and the continuous integration note of gac-s10c4a are shown as in every state. There is no empty organisation column.
- **Platform faults.** The `floors-unreadable` and `modes-unreadable` notices of `loadPlatformFloors` (gac-s10a2) are shown, as `role="alert"` blocks in every state of the view including the usable ones of gac-s10c4a, as `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` and `Platform fault: the platform's own modes file could not be read; every stage is block.` (the strings equal `'Platform fault: ' + FLOORS_UNREADABLE/MODES_UNREADABLE + '.'` in `src/enforcement/platform-floors.js`). "Corrupt" is defined: `governance/platform-floors.json` that is not valid JSON or holds a value below 3 (set with `setPlatformDir`, which also moves the default modes path to the same directory, so a floors-only test also calls `setModesPath` with the real modes file), and `governance/check-modes.json` that is not valid JSON or lacks a mode for a stage (set with `setModesPath`); `resetPlatformCache()` is called between criteria because `loadPlatformFloors` caches per process.
- **One source for the fault blocks.** The platform fault blocks are rendered once, by the builder, from `loadPlatformFloors().notices`; the gac-s10b2b1 notices module does not render the platform notices that `resolveTenantRules` also copies into `resolved.notices`, so a fault never appears twice (a test asserts exactly one occurrence).
- **Test mode line.** In `NODE_ENV=test` with no reader wired the resolver's state is `not-read-test-mode`; this story defines its line: `Rule files are not read in test mode`, shown with the platform values; it can appear only when `NODE_ENV` is `test`; if a double returns that state outside test mode it is shown as `unreadable` (above). `no-product` and `tenant-mismatch` are not reachable from `/gates`; if a double returns them they are shown as `unreadable` (above). The zero-product tenant has no resolver call at all and shows the `No repository:` notice of gac-s10b2b1 with the platform values.
- **Touchpoints.** `renderGatesBody` and `handleGetGates` in `src/web-ui/routes/gates.js`, the render function and module added by gac-s10c4a (`src/web-ui/modules/gates-settings.js`), `tests/check-gac-s10c4b-gates-states.js` (new, unit), `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (new). `server.js` and `playwright.config.js` are not changed. `governance/check-list.json` cites no line of these files, so `node scripts/check-gate-list.js` is a DoR check, not a criterion.
- MC-SEC-01 (mandatory security constraint on unsanitised text): escaped plain text; the token never appears in a page. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10c4a, gac-s10b2b1, gac-s10b2b2, gac-s10b1a (the resolver, merged), gac-s10a2 (the platform loader, merged)
- **Downstream:** gac-s19, gac-s11

## Acceptance Criteria

**AC1:** Given a product with no rule file or no connected repository (one row each), When the view is opened, Then it shows the table of seven rows with the platform value of each, the line `These are the platform's own values.`, the gac-s10b2b1 notice, and no empty organisation column.

**AC1b:** Given a tenant with no product that has a connected repository, When the view is opened, Then it shows the platform values only and the `No repository:` notice of gac-s10b2b1, and no resolver call is made.

**AC2:** Given an unreadable state and a malformed state (one row each), When the view is opened, Then it shows the platform values only, the line `These are the platform's own values. Your organisation's file is not in force.`, the gac-s10b2b1 notice, and does not show the note, the rejections or any organisation value.

**AC2b:** Given a resolver that throws, and a resolver that returns an unknown state, When the view is opened, Then the status is 200, the settings table shows the platform values with the line `These are the platform's own values. Your organisation's file is not in force.`, and no organisation value or `In force:` label is shown.

**AC3:** Given each of the states with no organisation column above (a `file` state is the control and does show `In force: your organisation`), When the view is opened, Then no state shows `In force: your organisation`.

**AC4:** Given a `governance/platform-floors.json` that is not valid JSON or holds a value below 3, When the view is opened, Then it shows `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.`

**AC5:** Given a `governance/check-modes.json` that is not valid JSON or lacks a mode for a stage, When the view is opened, Then it shows `Platform fault: the platform's own modes file could not be read; every stage is block.`

**AC5b:** Given the same corrupt modes file and a `no-file` state, When the view is opened, Then every stage mode in the Platform column is shown as `block`.

**AC5c:** Given a corrupt platform file and a usable state (a readable valid organisation file), When the view is opened, Then the platform fault notice is shown as a `role="alert"` block as well as the settings table.

**AC6:** Given `NODE_ENV=test` and no wired reader, When `handleGetGates` renders the view (a unit test), Then it shows the platform values, the line `These are the platform's own values.` and `Rule files are not read in test mode` (and, as a behavioural check of the seam, the same page for a wired reader double shows the organisation column).

**AC7:** Given `NODE_ENV=test` and a reader double serving the raised fixture (with a repository readable double), When `handleGetGates` renders the view (a unit test), Then the Your organisation column reads 4 and 4 and the Platform column reads 3 and 3 in the same page.

**AC8:** Given the visual spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, When it runs, Then it renders the real page body (no server change) at the four widths 320, 767, 768 and 1024 and asserts AC9 to AC12 at each (the widths 767 and 768 straddle the 768px rule of `DESIGN.md`, so the one row layout is asserted at 1024 and the stacked layout at 768 and below).

**AC9:** Given the view rendered from the raised fixture at 1024 pixels, When it is rendered, Then the top edges of the platform and organisation values of one setting differ by at most 2 pixels.

**AC10:** Given the view at 768, 767 and 320 pixels, When it is rendered, Then the second value's top is at least the first value's bottom and the left edges of the two values differ by at most 2 pixels (stacked inside the same setting block).

**AC11:** Given the view at 1024, 768 and 767 pixels, When it is rendered, Then `documentElement.scrollWidth` and `body.scrollWidth` are not greater than `clientWidth`; and at 320 pixels the same is asserted for the settings block's container and for each notice block, not for the whole document, because the pre-existing diagrams were never asserted at 320 (asserting the whole document at 320 is a separate later item and is an owner choice at DoR).

**AC12:** Given the view at 320, 767, 768 and 1024 pixels, When it is rendered, Then no block level element (`p`, `li`, `td`, `th`, `div`, `h2`, `h3`) inside the settings block and the notice blocks has `scrollWidth` greater than `clientWidth`.

## Out of Scope

- The settings table, rejections, hash line, CI note and notices for the usable states (gac-s10c4a); the state notices and refresh (gac-s10b2b1, gac-s10b2b2).
- The hash line in every state is gac-s10c4a's, not this story's.
- Applying settings to verdicts; the file's own text (gac-s19); editing (gac-s11, gac-s12).
- Any change to `server.js`, the Playwright configuration or the shared test server (owner decision D5, option A).

## NFRs

- **Performance:** No addition beyond gac-s10c4a.
- **Security:** Escaped output; tenant isolation as in gac-s10c4a; no token and no file text in the page.
- **Accessibility:** Notices are `role="alert"` blocks with their words; no colour-only state.
- **Audit:** Not applicable: display only.

## Complexity Rating

**Rating:** 2
**Reason:** A handful of states, a unit test seam and one visual spec at four widths, with no server change.
**Scope stability:** Stable

## Review findings answered

Run 7 (`review/gac-s10c4b-review-7.md`): 7-M1 (hooks, three pages): the hooks bullet. 7-M2 (one builder): the test seam bullet. 7-M3 (AC6, AC7 reachable and behavioural): the verification bullet and AC6, AC7. 7-M4 (conditional 320 criterion): AC11 and the owner choice. 7-M5 (layers, restoring corrupt files): the verification bullet, AC5b. 7-M6 (platform-only content): the platform values bullet, AC1.
Run 8 (`review/gac-s10c4b-review-8.md`): 8-M1 (builder and spec contract): the test seam bullet and the builder text in gac-s10c4a. 8-M2 (fail closed outcomes): the every other outcome bullet and AC2b. 8-M3 (owner file): the file now exists. 8-M4 (state entry): bookkeeping. 7-L4 (B2 names a screenshot comparison but D6 approved geometry assertions) and the 320 pixel scope: listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`.

Runs 1 to 3: carried (1-M4, 1-M7, 2-M8, 3-M5, 3-L4, 3-M3).
Run 6 (`review/gac-s10c4b-review-6.md`) and owner decisions D5, D6: 6-H1 (seam infeasible): option A, AC6 and AC7 unit tests, the old AC8 and the start script deleted. 6-M1 (B2 off by one): AC9 to AC12 are the layout-dependent criteria, AC8 names the spec; the classification bullet (D6). 6-M2 (untestable AC11, AC12): block level scope, tolerances, four widths. 6-M3 (no exact words): the platform values bullet, AC1, AC2. 6-M4 (wrong module, corrupt undefined): touchpoints and the platform faults bullet. 6-M5 (hide a colleague's note): AC2. 6-M6 (unreached states): AC1b and the test mode bullet. 6-M7 (upstream and the test mode line): dependencies and the test mode bullet. 6-L1 (process step): a DoR check. 6-L3 (AC5 two outcomes): AC5, AC5b. 6-L4 (faults in every state): AC5c.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
