## Story: Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view

**Story ID:** gac-s10c4a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's values and the platform's side by side, with what was rejected and which file version is in force**,
So that **anyone checking can see our rules are real, never below the platform minimum, and which version of the file they came from**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It shows, on the same gates view as the rule diagram, exactly what the next confirmation will apply and the last file hash that was recorded.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): the view shows only what `interpretTenantRules` (gac-s10a1) returned through `resolveTenantRules` and the cache (gac-s10b1a, gac-s10b1b); it computes nothing itself. Design system: `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav`. Structural compliance of the side by side layout is manual reviewer judgement by the platform owner at definition of ready (DoR); the layout-dependent AC is in gac-s10c4b.
- **Source.** The product's current effective settings from the cache (the same reading the next confirmation uses) and, alongside, the hash and time of the most recent recorded result from `latestRuleFileHash(tenantId, productId)` (gac-s10b2a). The view does not rebuild settings from recorded rows, so an organisation that has never confirmed a stage still sees its settings. The note is not recorded and is shown from the current read, and only to a person who passed the reachability check of gac-s10b1b. "In force" means the value the next confirmation will apply; the thresholds are applied by gac-s10c1a and the modes by gac-s10c2, and the view is released with them.
- **Touchpoints.** `handleGetGates` in `src/web-ui/routes/gates.js` and `src/web-ui/modules/gates-panel.js`: the settings block is rendered below gac-s10b2b's notice block and above the rule diagram (gac-s10c3 adds its note below the settings block). `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.
- **Fixtures** (one organisation file per criterion, under `tests/fixtures/`): `gac-s10c-tenant-rules-raised.json` (both minimums 4); `gac-s10c4a-rules-dor-warn.json` (`modes.definition-of-ready` `warn`, plus a valid `modes.discovery` `block`); `gac-s10c4a-rules-unknown-keys.json` (`foo`, `thresholds.foo`, `modes.deploy`); `gac-s10c4a-rules-gwt-above.json` (criteria 4, Given/When/Then 5); `gac-s10c4a-rules-high.json` (both 10); `gac-s10c4a-rules-note.json` (a 500 code point note containing markup).
- MC-SEC-01 (mandatory security constraint on unsanitised text): the note, rejection text and not recognised keys are escaped plain text through the one escaping function gac-s19 will also use. Tenant isolation: the view shows only the signed-in person's own organisation's settings. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b2a, gac-s10b1b, gac-s10a1 (the in-force statement is true once gac-s10c1a and gac-s10c2 ship)
- **Downstream:** gac-s10c4b, gac-s19, gac-s11

## Acceptance Criteria

**AC1:** Given a product with a readable valid file, When the gates view is opened, Then one table lists the two thresholds and the five stage modes, each row with the platform value, the organisation's value under the headings `Platform` and `Your organisation`, and the words `In force: platform` or `In force: your organisation`.

**AC2:** Given `gac-s10c4a-rules-dor-warn.json`, When the view is opened, Then a rejection is listed with the setting `modes.definition-of-ready`, the value `warn` and the platform mode `block`.

**AC3:** Given `gac-s10c4a-rules-unknown-keys.json`, When the view is opened, Then `foo`, `thresholds.foo` and `modes.deploy` are listed under `Not recognised`.

**AC4:** Given `gac-s10c4a-rules-note.json`, When the view is opened, Then the note text equals the input after unescaping and the markup is escaped in the page.

**AC5:** Given an organisation that has never confirmed a stage, When the view is opened, Then its settings show and the hash line says `No stage confirmed yet`.

**AC6:** Given a stored row whose hash equals the hash of the file now in force, When the view is opened, Then the hash line shows it as `Last recorded hash`.

**AC7:** Given a stored row (inserted directly, not by a confirmation) whose hash differs from the file now in force, When the view is opened, Then the view says the file changed since the last confirmation and shows both hashes.

**AC8:** Given the most recent row has a null or `none` hash, When the view is opened, Then it is labelled per gac-s10b2b (`recorded before rule files existed` or none) and not compared.

**AC9:** Given `gac-s10c4a-rules-gwt-above.json`, When the view is opened, Then it lists the gac-s10a1 rejection that says the value can never be met and shows the Given/When/Then minimum 3 in force.

**AC10:** Given `gac-s10c4a-rules-high.json`, When the view is opened, Then it shows a notice that a story needs 10 acceptance criteria to pass and stories below it will fail.

**AC11:** Given two organisations with different files, When each opens the view, Then each sees only its own settings.

**AC12:** Given the table, When the page markup is read, Then the headings `Platform` and `Your organisation` are text, in reading order, with no state carried by colour alone (a markup assertion, not a screen reader run).

**AC13:** Given the edits to the gates view, When `node scripts/check-gate-list.js` and the tests that run it execute, Then they pass.

## Out of Scope

- The states with no organisation column, platform faults, the test seam and the visual test (gac-s10c4b); the state notices and refresh (gac-s10b2b); the CI note (gac-s10c3).
- Applying settings to verdicts (gac-s10c1a, gac-s10c1b, gac-s10c2); the file's own text (gac-s19); editing (gac-s11, gac-s12).

## NFRs

- **Performance:** One cached read and one indexed hash query; under 100 milliseconds when cached.
- **Security:** Tenant isolation; all file-derived text escaped.
- **Accessibility:** Text headings in reading order; no colour-only state.
- **Audit:** The hash shown is the one recorded with results.

## Complexity Rating

**Rating:** 2
**Reason:** Display only, with a table, a hash comparison and fixtures to name.
**Scope stability:** Stable

## Review findings answered

Run 1: 1-H3 (AC5 data source contradicts itself, four assertions): the source paragraph and AC1 to AC8. 1-M6 (lock-out): AC9, AC10. 1-L1, 1-L2: exact rejection strings, one escaping function.
Run 2: 2-M3 (no query for the hash): `latestRuleFileHash`, AC6 to AC8.
Run 3 (`review/gac-s10c4-review-3.md`): 3-M1 (fixture per AC): the fixtures paragraph and each AC names its file. 3-M2 (one display described twice): AC1 merges thresholds, modes and "in force" with the exact words; the rejection AC has one example. 3-M3 (touchpoints, order of insertion): the touchpoints paragraph. 3-M4 (how the test creates the differing hash): AC7 inserts a row directly, AC8 covers null and none. 3-M5 (size): split. 3-L1 (two assertions): AC4 one. 3-L2 (c1 dependency): dropped, the in-force statement explains the release order. 3-L3 (screen reader): AC12 is a markup assertion. 3-L4 (RISK-ACCEPT category): in gac-s10c4b.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
