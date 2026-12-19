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
- **The layout-dependent criteria are classified now (CLAUDE.md B2: every criterion that only a browser rendering CSS layout can verify is classified at DoR).** AC9 to AC12 are layout-dependent and are verified by an automated visual test `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright) at widths 320, 767, 768 and 1024 with a 2 pixel tolerance, scoped to block level elements. The only permitted alternative is a RISK-ACCEPT in `decisions.md` with a manual smoke script and a post-deployment smoke action item, chosen at DoR and recorded under the category RISK-ACCEPT. 320 pixels was never asserted on this page before; if the pre-existing content (diagrams, legend) overflows there, the criterion is limited to the settings block and its container, and that is stated in the test, not silently dropped.
- **The test seam (D5, option A).** There is no server change and no start script. The visual spec follows the precedent of `tests/e2e/gac-s2-gates-view.spec.js`: it renders the real page body with `renderShell` and `renderGatesBody` from the same render function the route uses, with `view.settings` built from `gac-s10c-tenant-rules-raised.json` by the real `interpretTenantRules`, and serves it through `page.route('**/gates-fixture', ...)`. The `NODE_ENV=test` behaviour of the route (no reader wired; a reader double wired) is covered by unit tests of `handleGetGates`, not by the browser.
- **Platform values.** They come from `loadPlatformFloors()` (gac-s10a2; `{ floors, platformModes, notices }`), because in `unreadable` and `malformed` the resolver's `settings` is `null`. The table has one value column headed `Platform`; for `unreadable` and `malformed` a line above it reads `These are the platform's own values. Your organisation's file is not in force.`; for `no-file` and `no-repository` the line reads `These are the platform's own values.` There is no empty organisation column.
- **Platform faults.** The `floors-unreadable` and `modes-unreadable` notices of `loadPlatformFloors` (gac-s10a2) are shown, as `role="alert"` blocks in every state of the view including the usable ones of gac-s10c4a, as `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` and `Platform fault: the platform's own modes file could not be read; every stage is block.` (the strings equal `'Platform fault: ' + FLOORS_UNREADABLE/MODES_UNREADABLE + '.'` in `src/enforcement/platform-floors.js`). "Corrupt" is defined: `governance/platform-floors.json` that is not valid JSON or holds a value below 3 (set with `setPlatformDir`), and `governance/check-modes.json` that is not valid JSON or lacks a mode for a stage (set with `setModesPath`); `resetPlatformCache()` is called between criteria because `loadPlatformFloors` caches per process.
- **Test mode line.** In `NODE_ENV=test` with no reader wired the resolver's state is `not-read-test-mode`; this story defines its line: `Rule files are not read in test mode`, shown with the platform values; it can appear only when `NODE_ENV` is `test`. `no-product` and `tenant-mismatch` are not reachable from `/gates` and have no display. The zero-product tenant has no resolver call at all and shows the `No repository:` notice of gac-s10b2b1 with the platform values.
- **Touchpoints.** `renderGatesBody` and `handleGetGates` in `src/web-ui/routes/gates.js`, the render function and module added by gac-s10c4a (`src/web-ui/modules/gates-settings.js`), `tests/check-gac-s10c4b-gates-states.js` (new, unit), `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (new). `server.js` and `playwright.config.js` are not changed. `governance/check-list.json` cites no line of these files, so `node scripts/check-gate-list.js` is a DoR check, not a criterion.
- MC-SEC-01 (mandatory security constraint on unsanitised text): escaped plain text; the token never appears in a page. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10c4a, gac-s10b2b1, gac-s10b2b2, gac-s10b1a (the resolver, merged), gac-s10a2 (the platform loader, merged)
- **Downstream:** gac-s19, gac-s11

## Acceptance Criteria

**AC1:** Given a product with no rule file or no connected repository (one row each), When the view is opened, Then it shows the platform values only, the line `These are the platform's own values.`, the gac-s10b2b1 notice, and no empty organisation column.

**AC1b:** Given a tenant with no product that has a connected repository, When the view is opened, Then it shows the platform values only and the `No repository:` notice of gac-s10b2b1, and no resolver call is made.

**AC2:** Given an unreadable state and a malformed state (one row each), When the view is opened, Then it shows the platform values only, the line `These are the platform's own values. Your organisation's file is not in force.`, the gac-s10b2b1 notice, and does not show the note, the rejections or any organisation value.

**AC3:** Given each of the states above, When the view is opened, Then no state shows `In force: your organisation`.

**AC4:** Given a `governance/platform-floors.json` that is not valid JSON or holds a value below 3, When the view is opened, Then it shows `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.`

**AC5:** Given a `governance/check-modes.json` that is not valid JSON or lacks a mode for a stage, When the view is opened, Then it shows `Platform fault: the platform's own modes file could not be read; every stage is block.`

**AC5b:** Given the same corrupt modes file, When the view is opened, Then every stage mode in the table is shown as `block`.

**AC5c:** Given a corrupt platform file and a usable state (a readable valid organisation file), When the view is opened, Then the platform fault notice is shown as a `role="alert"` block as well as the settings table.

**AC6:** Given `NODE_ENV=test` and no wired reader, When `handleGetGates` renders the view (a unit test), Then it shows the platform values and `Rule files are not read in test mode`.

**AC7:** Given `NODE_ENV=test` and a reader double serving the raised fixture (with a repository readable double), When `handleGetGates` renders the view (a unit test), Then the organisation column shows 4 and 4.

**AC8:** Given the visual spec `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`, When it runs, Then it renders the real page body (no server change) at the four widths 320, 767, 768 and 1024 and asserts AC9 to AC12 at each (the widths 767 and 768 straddle the 768px rule of `DESIGN.md`, so the one row layout is asserted at 1024 and the stacked layout at 768 and below).

**AC9:** Given the view rendered from the raised fixture at 1024 pixels, When it is rendered, Then the top edges of the platform and organisation values of one setting differ by at most 2 pixels.

**AC10:** Given the view at 768, 767 and 320 pixels, When it is rendered, Then the second value's top is at least the first value's bottom and the left edges of the two values differ by at most 2 pixels (stacked inside the same setting block).

**AC11:** Given the view at 320, 767, 768 and 1024 pixels, When it is rendered, Then `documentElement.scrollWidth` is not greater than `clientWidth`, and the same holds for the settings block's container.

**AC12:** Given the view at 320, 767, 768 and 1024 pixels, When it is rendered, Then no block level element (`p`, `li`, `td`, `th`, `div`, `h2`, `h3`) inside the settings block and the notice blocks has `scrollWidth` greater than `clientWidth`.

## Out of Scope

- The settings table, rejections, hash line, CI note and notices for the usable states (gac-s10c4a); the state notices and refresh (gac-s10b2b1, gac-s10b2b2).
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
