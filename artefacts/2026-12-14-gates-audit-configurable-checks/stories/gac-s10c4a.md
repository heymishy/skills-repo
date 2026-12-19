## Story: Show the organisation's settings beside the platform's, with rejections and the file's hash, on the gates view

**Story ID:** gac-s10c4a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [web-ui]
**hasDesignSystemTrack:** true

## User Story

As a **sceptical lead engineer**,
I want to **see my organisation's values and the platform's side by side, with what was rejected and which file version is in force, and to be told that continuous integration only reports**,
So that **anyone checking can see our rules are real, never below the platform minimum, which version of the file they came from, and that nobody believes continuous integration enforces what it only reports**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Metric 3 (a person who did not build it can understand the view); Metric 5 (tenants use the configurability); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It shows, on the same gates view as the rule diagram, exactly what the next confirmation will apply and the last file hash that was recorded.

## Architecture Constraints

- **Repaired 2026-12-19 after run 6 and the owner decisions** (`reference/gac-s10-group2-owner-confirmations.md`: B1, C2, D1 to D4). It is released together with gac-s10c4b (the states with no organisation column and the visual test), so the stacked layout is never in production unverified, and with gac-s10b2b1 and gac-s10b2b2 (the product selection and notices it sits below).
- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`): the view computes no rule. **The Platform column comes from `loadPlatformFloors()` (gac-s10a2: `{ floors, platformModes, notices }`) and the Your organisation column from `resolvedRules.settings` (the effective values) of `resolveTenantRules` (gac-s10b1a) and the cache (gac-s10b1b).** The view uses the one resolved object gac-s10b2b1's handler obtains for the selected product (one `resolveTenantRules` call per page, never a second), and builds `view.settings` from it and from `loadPlatformFloors()`; the call is made with the viewer's own token and the session's tenant, and a person whose own reachability check fails sees no colleague's text.
- **"In force" (D1).** `In force: your organisation` means the effective value differs from the platform value; otherwise `In force: platform`. The resolver cannot show whether a file set a value equal to the platform's, so such a row reads `In force: platform`; a value the file set that was rejected also reads `In force: platform` (the rejection is listed separately).
- **Design system and markup.** `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav`. New CSS uses the design tokens only and `node scripts/check-design-tokens.js` is run on each changed file. Markup: a `<table>` with `<th scope="col">` headings above 768 pixels; at 768 pixels and below each row is shown as a block whose cells keep their text labels in the page (`<span>Platform:</span>`, `<span>Your organisation:</span>`, visually hidden above 768 pixels, never CSS `content`), so reading order and text labels are the same at every width. Structural compliance is the platform owner's manual review at definition of ready (DoR); the layout-dependent criteria are classified in gac-s10c4b (AC9 to AC12 there).
- **Source of the hash line.** `latestRuleFileHash(tenantId, productId)` (gac-s10b2a) returns `{ hash, recordedAt }` or `null`; `deps.latestRuleFileHash` is the test seam, defaulting to the exported function of `gate-check-results.js`. The hash line is shown in every state that has a product (a tenant with no product that has a connected repository has none). If the query throws, the settings still render and the hash line reads `The last recorded hash could not be read.`; the view never answers 500 for it. The view does not rebuild settings from recorded rows, so an organisation that has never confirmed a stage still sees its settings.
- **Markup hooks and the shared builder (gac-s10c4b 7-M1, 7-M2).** The settings block carries `data-gv="settings"`, each setting row `data-gv-row`, and the two values of a row `data-gv-value="platform"` and `data-gv-value="organisation"`; notice blocks are `role="alert"`; the settings block's container is its nearest ancestor `div.gv`. The view data is built by one exported function `buildSettingsView({ resolved, platform, hashRow })` in `src/web-ui/modules/gates-settings.js`, which `handleGetGates` calls and which gac-s10c4b's visual spec calls too, so neither assembles the view by hand; gac-s10c4b extends it for the states with no organisation column.
- **The builder's contract (c4a 8-M1, c4b 8-M1).** `buildSettingsView({ resolved, platform, hashRow, hashError })` returns the `view.settings` field and is the only place the table, the platform fault blocks, the hash line, the changed notice and the CI note are decided. `resolved` is `null` when no resolver call was made (the tenant has no product with a connected repository); `hashRow` is `{ hash, recordedAt }`, `null` for no row, or not given when there is no product; `hashError` is true when the query threw. For every state it returns the platform fault blocks (from `loadPlatformFloors().notices`, as `role="alert"` blocks with the two exact strings of gac-s10c4b), the table (seven rows; the organisation column and the `In force` labels only in state `file`), the lead line for the state, and the hash line and CI note. For the states `unreadable`, `malformed`, `no-file`, `no-repository`, `not-read-test-mode`, an unknown state and `resolved` of `null` the table has the headings `Setting` and `Platform` only; this story ships that minimal platform-only rendering so that AC8c and AC14 pass without gac-s10c4b, and gac-s10c4b specifies the wording line by line and tests it.
- **Hash line rules (D3, 7-H1).** The hash is compared with `resolvedRules.hash` only when the resolver's state is `file`, `no-file` or `malformed` with a resolved hash other than `none` (a malformed file the interpreter read has its real hash; an over 1 MB file has none, because it is never hashed); in `unreadable`, `no-repository` and `not-read-test-mode` the line shows `Last recorded hash` (or `No result recorded for this product yet`) and never the changed notice or `Hash now in force`. A recorded `none` is a real confirmed absence and is compared; a null hash is not compared and is labelled `recorded before rule files existed`. When no row is found for the selected product the line reads `No result recorded for this product yet` (owner decision B1; the later story gac-s20 lists rows by feature). The recorded time is shown as the ISO 8601 string `latestRuleFileHash` returns, unchanged and escaped, labelled `recorded` (for example `Last recorded hash: <hash>, recorded 2026-12-19T10:00:00.000Z`); a friendlier format is a display choice left to the owner. The hash line in every state is this story's (gac-s10c4b shows no hash line of its own).
- **Exact text (7-M1).** Row labels, in this order, are `thresholds.acceptanceCriteriaMinimum`, `thresholds.givenWhenThenMinimum`, `modes.discovery`, `modes.benefit-metric`, `modes.definition`, `modes.test-plan`, `modes.definition-of-ready`. The rejection list sits under the heading `Rejected` and each entry is one line, `<setting>: <given> <reason>` (for example `modes.definition-of-ready: warn is weaker than the platform mode block` and `thresholds.givenWhenThenMinimum: 5 is above the acceptance criteria minimum of 4, so no story could meet it`), where the three parts are the resolver's `setting`, `given` and `reason`. The note sits under the heading `Note from your organisation`. These display words are recorded in decisions.md as proposed in review run 6 and confirmed or amended by the owner at definition of ready.
- **What sits inside the settings element.** The hash line, the rejection list, the not recognised list, the note and the high minimum notices sit inside the element marked `data-gv="settings"`, so the visual overflow check of gac-s10c4b reaches them.
- **Return shape and small pins from the test plan.** `buildSettingsView` returns an HTML string for `view.settings` (as the notices module does for `view.notices`). The heading over the unknown keys is `Not recognised` (listed with the other display words for the owner). The high minimum notices are `role="alert"` blocks. A recorded `none` with state `no-file` now is equal, so no changed notice; a real stored hash with state `no-file` now is a change.
- **High minimum notice (D2).** When an effective minimum is 10 or more the view shows `Stories need <n> acceptance criteria to pass, and stories with fewer will fail` (and, for the Given/When/Then minimum, `Stories need <n> Given/When/Then criteria to pass, and stories with fewer will fail`).
- **Display limits for not recognised keys (D4).** Each entry is cut to its first 100 code points and at most 20 entries are shown, followed by `and <n> more not shown` (the same numbers as gac-s10b2a AC15).
- **The CI note (C2).** The view shows, in every state and for a viewer with no product too, below the settings block (or in its place when there is none), the exact note `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.`
- **Touchpoints.** `renderGatesBody` and `handleGetGates` in `src/web-ui/routes/gates.js` (the settings block after gac-s10b2b1's notice block and before the legend and diagrams; its data goes in a new `view.settings` field), a new module `src/web-ui/modules/gates-settings.js` (render functions), `deps.resolveTenantRules`, `deps.loadPlatformFloors` and `deps.latestRuleFileHash` as the test seams. `gates-panel.js` is not changed (its `PANEL_CSS` already holds `.gv-notice`). Tests: `tests/check-gac-s10c4a-gates-settings.js` (new); tests that read committed files tolerate CRLF checkouts. `governance/check-list.json` cites no line of the files edited, so `node scripts/check-gate-list.js` is a DoR check, not a criterion.
- **Fixtures** (one organisation file per criterion, under `tests/fixtures/`): `gac-s10c-tenant-rules-raised.json` (both minimums 4, exists); `gac-s10c4a-rules-dor-warn.json` (`modes.definition-of-ready` `warn`, plus a valid `modes.discovery` `block`); `gac-s10c4a-rules-unknown-keys.json` (`foo`, `thresholds.foo`, `modes.deploy`); `tests/fixtures/gac-s10a1-gwt-above-criteria.json` (exists: criteria 4, Given/When/Then 5; reused); `gac-s10c4a-rules-high.json` (both 10); `gac-s10c4a-rules-note.json` (a 500 code point note containing markup).
- MC-SEC-01 (mandatory security constraint on unsanitised text): the note, rejection text and not recognised keys are escaped plain text through `escapeText` (`escHtml`, exported from `routes/gates.js`, the one function gac-s19 will also use). Tenant isolation: the view shows only the signed-in person's own organisation's settings. Product constraints 2 and 5.

## Dependencies

- **Upstream:** gac-s10b2a (`latestRuleFileHash`), gac-s10b2b1 (the product selection and the notice block this block sits below), gac-s10b1b, gac-s10a1, gac-s10a2 (`loadPlatformFloors`); the in-force statement is true once gac-s10c1a and gac-s10c2 ship (both merged, held `releaseReady: false`, so the view must not ship before they do)
- **Downstream:** gac-s10c4b, gac-s19, gac-s11, gac-s20

## Acceptance Criteria

**AC1:** Given a product with a readable valid file, When the gates view is opened, Then one table has the headings `Setting`, `Platform` and `Your organisation` and seven rows (the two thresholds, then the five stage modes in the order discovery, benefit-metric, definition, test-plan, definition-of-ready); each row shows the platform value and the effective organisation value, and carries `In force: your organisation` when the effective value differs from the platform value and `In force: platform` when it does not.

**AC1b:** Given `gac-s10c-tenant-rules-raised.json`, Then both threshold rows read 4 and `In force: your organisation` and every mode row reads `In force: platform`; and Given `gac-s10c4a-rules-dor-warn.json`, Then the `modes.discovery` row reads `block` and `In force: your organisation` (the platform's discovery mode in `governance/check-modes.json` is `warn`, so the value differs), and the `modes.definition-of-ready` row reads `block` and `In force: platform`.

**AC2:** Given `gac-s10c4a-rules-dor-warn.json`, When the view is opened, Then a rejection is listed with the setting `modes.definition-of-ready`, the value `warn` and the platform mode `block`.

**AC3:** Given `gac-s10c4a-rules-unknown-keys.json`, When the view is opened, Then `foo`, `thresholds.foo` and `modes.deploy` are listed under `Not recognised`.

**AC3b:** Given a file with 30 unknown keys of 200 characters each, When the view is opened, Then 20 entries of at most 100 code points are shown, followed by `and 10 more not shown`.

**AC4:** Given `gac-s10c4a-rules-note.json`, When the view is opened, Then the note text equals the input after unescaping and the markup is escaped in the page.

**AC5:** Given an organisation that has never confirmed a stage, When the view is opened, Then its settings show and the hash line says `No result recorded for this product yet`.

**AC6:** Given a stored row whose hash equals the hash of the file now in force, When the view is opened, Then the hash line reads `Last recorded hash: <hash>, recorded <ISO 8601 time>`.

**AC7:** Given a stored row (inserted directly, not by a confirmation) whose hash differs from the hash of the file now in force, When the view is opened, Then the view shows `The rule file changed since the last confirmation.` and both hashes, labelled `Last recorded hash` and `Hash now in force`.

**AC8:** Given the most recent row has a null hash, When the view is opened, Then the hash line reads `Last recorded hash: recorded before rule files existed` and the hashes are not compared.

**AC8b:** Given the most recent row has the hash `none` and a file is now in force, When the view is opened, Then the view shows `The rule file changed since the last confirmation.` with `Last recorded hash: none`.

**AC8c:** Given the resolver state `unreadable` (and, separately, `no-repository`, and `malformed` with the reason `the file is over 1 MB and cannot be read`) and a stored row with a real hash, When the view is opened, Then the hash line shows `Last recorded hash` with that hash and the recorded time, and the page contains neither `The rule file changed since the last confirmation.` nor `Hash now in force`.

**AC8d:** Given the hash query throws, When the view is opened, Then the settings table and the CI note are shown, the hash line reads `The last recorded hash could not be read.`, and the status is 200.

**AC9:** Given `tests/fixtures/gac-s10a1-gwt-above-criteria.json`, When the view is opened, Then it lists the gac-s10a1 rejection `is above the acceptance criteria minimum of 4, so no story could meet it` and shows the Given/When/Then minimum 3 in force (the platform's, since the value was rejected).

**AC10:** Given `gac-s10c4a-rules-high.json` (both minimums 10), When the view is opened, Then it shows `Stories need 10 acceptance criteria to pass, and stories with fewer will fail` and, as a separate notice, `Stories need 10 Given/When/Then criteria to pass, and stories with fewer will fail`; and Given an effective minimum below 10 (the raised fixture), Then neither notice is shown.

**AC11:** Given two organisations with different files, When each opens the view, Then each sees only its own settings, and the resolver double is called once per page.

**AC12:** Given a file with a note and rejections that is cached for one person, and a second person whose own reachability check fails, When the second person opens the view, Then the note, the organisation column and the rejections are not shown and the `Could not read` notice is.

**AC13:** Given the table markup (both the table form and the stacked block form, which differ only in CSS), When the page markup is read, Then the headings `Platform` and `Your organisation` are text, in reading order, the per row labels are text in the page (not CSS `content`), and the hooks above are present, and no state is carried by colour alone (a markup assertion, not a screen reader run).

**AC14:** Given any state of the view (a readable file, no repository, unreadable, malformed, no product) and a viewer, When the page is opened, Then it contains the exact note `Continuous integration only reports organisation rules on a pull request; it does not block the pull request.` once.

## Out of Scope

- The states with no organisation column, platform fault notices and the visual test (gac-s10c4b); the state notices and refresh (gac-s10b2b1, gac-s10b2b2); the continuous integration report itself (gac-s10c3a, gac-s10c3b).
- The hash line in states without a product; the date in a friendlier format.
- Applying settings to verdicts (gac-s10c1a, gac-s10c1b, gac-s10c2); the file's own text (gac-s19); editing (gac-s11, gac-s12); listing recorded results by feature (gac-s20).

## NFRs

- **Performance:** One cached read and one indexed hash query; under 100 milliseconds when cached; a view within 60 seconds of a successful read by the same person adds no repository request beyond gac-s10b2b1's.
- **Security:** Tenant isolation; all file-derived text escaped; a person whose own check fails sees no colleague's text.
- **Accessibility:** Text headings in reading order; no colour-only state; notices are `role="alert"` where gac-s10b2b1 defines them.
- **Audit:** The hash shown is the one recorded with results.

## Complexity Rating

**Rating:** 2
**Reason:** Display only, with a table, a hash comparison and fixtures to name.
**Scope stability:** Stable

## Review findings answered

Run 8 (`review/gac-s10c4a-review-8.md`): 8-M1 (builder contract): the builder bullet. 8-M2 (over 1 MB malformed has hash none): the hash line rule and AC8c. 8-M3 (owner file): the file now exists. 8-M4 (state entry): bookkeeping.
Run 7 (`review/gac-s10c4a-review-7.md`): 7-H1 (false changed notice in non-usable states): the hash line rules and AC8c. 7-M1 (exact strings): the exact text bullet. 7-M2 (no existing date format): the ISO string, an owner choice. 7-M3 (hash query failure, zero-product view, seam): the hash source bullet and AC8d. 7-M4 (one resolver call): the Source bullet and AC11. 7-M5 (state entry `acTotal` and `hasDesignSystemTrack`): corrected through the advance harness before definition of ready (bookkeeping, recorded in decisions.md). 7-M6 (wording not owner-approved verbatim): listed for the owner in `reference/gac-s10-group2b-owner-confirmations.md`.

Runs 1 to 3: carried from the earlier text (1-H3, 1-M6, 1-L1, 1-L2, 2-M3, 3-M1 to 3-M5, 3-L1 to 3-L4).
Run 6 (`review/gac-s10c4a-review-6.md`) and owner decisions D1 to D4, C2, B1: 6-H1 (AC1 undefined cells): the Platform column source, the "In force" rule (D1), AC1, AC1b. 6-M1 (dependency): corrected. 6-M2 (wrong module): the touchpoints bullet. 6-M3 (AC8 and none): AC6 to AC8b (D3). 6-M4 (AC10 text): AC10 (D2). 6-M5 (display cap): AC3b (D4). 6-M6 (reachability criterion): AC12. 6-M7 (stacked layout markup): the markup bullet, AC13. 6-M8 (tokens): the design bullet. 6-L2 (fixture reuse, quoted rejection): the fixtures bullet, AC9. 6-L3 (escaping function name): MC-SEC-01. 6-L4 (hash line in every state): the hash line source. 6-L5 (released together): the first bullet. 6-L6 (process step): a DoR check. The CI note moved here from gac-s10c3 (C2): AC14.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
