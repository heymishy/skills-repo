## Story: Show the gates view when there is no organisation column, when a platform file is faulty, and at three widths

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
**How:** It covers the states of the view that have no organisation column, the platform fault notices, the test seam the visual test needs, and the one layout-dependent criterion.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). Design system: `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav`. Structural compliance of the side by side pattern is manual reviewer judgement against `DESIGN.md` by the platform owner at definition of ready (DoR).
- **The layout-dependent criterion is classified now (CLAUDE.md B2).** AC10 to AC13 are verified by an automated visual test `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (Playwright, widths 320, 767 and 1024). A RISK-ACCEPT in `decisions.md` plus a manual smoke script and a post-deployment smoke action item is the only permitted alternative, to be chosen at DoR, and would be recorded under the category RISK-ACCEPT.
- **The test seam.** In `NODE_ENV=test` the view uses a reader if one has been wired (`setReadTenantRulesFile`, gac-s10b1a) and otherwise shows the platform values with the notice `Rule files are not read in test mode`. The Playwright server start script wires a test reader serving `tests/fixtures/gac-s10c-tenant-rules-raised.json`, so the spec reaches an organisation column.
- **Platform faults.** The `floors-unreadable` and `modes-unreadable` notices of `loadPlatformFloors` (gac-s10a2) are shown as `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.` and `Platform fault: the platform's own modes file could not be read; every stage is block.`
- **States with no organisation column.** `no-file`, `no-repository`, `unreadable` and `malformed` show the platform values only, labelled as the platform's own and not as in force for the last two, with the notice of gac-s10b2b and no empty column.
- **Touchpoints.** `src/web-ui/routes/gates.js`, `src/web-ui/modules/gates-panel.js`, the Playwright start script and `tests/e2e/gac-s10c4b-gates-settings-view.spec.js`; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.

## Dependencies

- **Upstream:** gac-s10c4a, gac-s10b2b
- **Downstream:** gac-s19, gac-s11

## Acceptance Criteria

**AC1:** Given a product with no rule file or no connected repository, When the view is opened, Then it shows the platform values only, the gac-s10b2b notice, and no empty organisation column.

**AC2:** Given an unreadable state, When the view is opened, Then it shows the platform values only, labelled as the platform's own and not as in force, with the gac-s10b2b notice.

**AC3:** Given a malformed state, When the view is opened, Then it shows the platform values only, labelled as the platform's own and not as in force, with the gac-s10b2b notice.

**AC4:** Given a corrupt `governance/platform-floors.json`, When the view is opened, Then it shows `Platform fault: the platform's own floors file could not be read; the last resort values 3, 3 and block are in force.`

**AC5:** Given a corrupt `governance/check-modes.json`, When the view is opened, Then it shows `Platform fault: the platform's own modes file could not be read; every stage is block.` and every stage mode is shown as `block`.

**AC6:** Given `NODE_ENV=test` and no wired reader, When the view is opened, Then it shows the platform values and `Rule files are not read in test mode`.

**AC7:** Given `NODE_ENV=test` and the test reader serving the raised fixture, When the view is opened, Then the organisation column shows 4 and 4.

**AC8:** Given the Playwright server start script, When the spec starts, Then the test reader is wired from the fixture file named above.

**AC9:** Given the view at 1024 pixels in the automated visual test, When it is rendered, Then the platform and organisation values of one setting sit on one row.

**AC10:** Given the view at 767 and at 320 pixels, When it is rendered, Then the two values of each setting are stacked inside the same setting block, the second below the first with the same left edge.

**AC11:** Given the view at 1024, 767 and 320 pixels, When it is rendered, Then `documentElement.scrollWidth` is not greater than `clientWidth`.

**AC12:** Given the view at 1024, 767 and 320 pixels, When it is rendered, Then no text element's `scrollWidth` is greater than its `clientWidth`.

**AC13:** Given the edits to the gates view and the start script, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass.

## Out of Scope

- The settings table, rejections, hash line and notices for the usable states (gac-s10c4a); the state notices and refresh (gac-s10b2b); the CI note (gac-s10c3).
- Applying settings to verdicts; the file's own text (gac-s19); editing (gac-s11, gac-s12).

## NFRs

- **Performance:** No addition beyond gac-s10c4a.
- **Security:** Escaped output; tenant isolation as in gac-s10c4a.
- **Accessibility:** Notices are `role="alert"` blocks with their words; no colour-only state.
- **Audit:** Not applicable: display only.

## Complexity Rating

**Rating:** 2
**Reason:** A handful of states, a test seam and one visual spec at three widths.
**Scope stability:** Stable

## Review findings answered

Run 1: 1-M4 (unreadable in the view), 1-M7 (design, objective assertions): AC2, AC3, AC9 to AC12.
Run 2 (`review/gac-s10c-review-2.md`): 2-M4 (no test-mode seam for the visual spec): the seam paragraph and AC6 to AC8. 2-M8 (floors and modes notices never shown): AC4, AC5.
Run 3 (`review/gac-s10c4-review-3.md`): 3-M5 (size): split from gac-s10c4a, keeping the layout-dependent criterion in a small story. 3-L4 (RISK-ACCEPT category named now): the classification paragraph. 3-M3 (touchpoints): named, including the start script and spec.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
