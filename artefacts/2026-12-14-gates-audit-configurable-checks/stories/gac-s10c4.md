**Superseded 2026-12-18 by gac-s10c4a and gac-s10c4b (split after review run 3; owner-approved).**

## Story: Show the organisation's settings beside the platform's on the gates view

**Story ID:** gac-s10c4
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

- ADR-013 (architecture decision record 13): the view shows only what `interpretTenantRules` (gac-s10a) returned, through the cache of gac-s10b1; it computes nothing itself.
- **The view's source.** The product's current effective settings from the gac-s10b1 cache (the same reading the next confirmation uses, so the view matches what runs), with the hash of the most recent recorded result alongside, from `latestRuleFileHash(tenantId, productId)` and the `product_id` column added by gac-s10b2. The view does not rebuild settings from recorded rows, so an organisation that has never confirmed a stage still sees its settings. The note is not recorded and is shown from the current read.
- **The test-mode seam.** In `NODE_ENV=test` the view uses a reader if one has been wired (`setReadTenantRulesFile`, gac-s10b1) and otherwise shows the platform values with the notice "Rule files are not read in test mode". The Playwright server start script wires a test reader that serves `tests/fixtures/gac-s10c-tenant-rules-raised.json` (the same fixture as gac-s10c1 AC8), so the visual spec can reach an organisation column.
- **Platform faults.** The `floors-unreadable` and `modes-unreadable` notices from gac-s10a are shown on the view as a platform fault ("the platform's own floors file could not be read; the last resort values of 3, 3 and block are in force"), so a corrupt `governance/platform-floors.json` is never silent.
- The state notices for no repository, no file, unreadable and malformed are drawn by gac-s10b2; this story adds the settings display and does not redraw them. For an unreadable or malformed state this view shows the platform values only, labelled as the platform's own and not as in force.
- Design system: follows `DESIGN.md` including its 768px rule; `hasDesignSystemTrack: true`; server rendered through `renderShellWithNav`. The side by side display is a layout pattern, so its structural compliance is manual reviewer judgement against `DESIGN.md` by the platform owner at definition of ready (DoR). The one CSS-layout-dependent acceptance criterion (AC20) is classified now: an automated visual test `tests/e2e/gac-s10c4-gates-settings-view.spec.js` (Playwright, widths 320, 767 and 1024); a RISK-ACCEPT with a manual smoke script is the only permitted alternative, to be chosen at DoR.
- MC-SEC-01 (mandatory security constraint on unsanitised text): the note, rejection text and not recognised keys are escaped plain text, through the one escaping function gac-s19 will also use. Tenant isolation: the view shows only the signed-in person's own organisation's settings.
- Product constraints 2 (floors cannot be weakened) and 5 (files versioned and hashed).
- **Touchpoints named.** The gates view module and `src/web-ui/routes/`; `governance/check-list.json` and the tests that run `node scripts/check-gate-list.js` if a cited line moves.

## Dependencies

- **Upstream:** gac-s10b2 (state notices, `latestRuleFileHash`, `product_id`) and gac-s10c1 (the settings in force); gac-s10b1 and gac-s10a through them
- **Downstream:** gac-s19, gac-s11

## Acceptance Criteria

**AC1:** Given a product with a readable valid file, When the gates view is opened, Then each of the two thresholds and five stage modes shows the platform value and the organisation's value side by side under the text headings "Platform" and "Your organisation".

**AC2:** Given the same view, When it is read, Then each setting states which value is in force.

**AC3:** Given a file with a rejected setting, When the view is opened, Then the rejection is listed with the setting, the value given and the floor or platform mode.

**AC4:** Given a file that sets definition-of-ready to `warn`, When the view is opened, Then the list shows the rejection naming `modes.definition-of-ready`, the value `warn` and the platform mode `block`.

**AC5:** Given a file with keys the format does not define, When the view is opened, Then each is listed under "not recognised" as a dotted path.

**AC6:** Given a note of 500 code points that contains markup, When the view is opened, Then it appears as escaped plain text, whole, and nothing in it runs.

**AC7:** Given an organisation that has never confirmed a stage, When the view is opened, Then its settings show and the hash line says "no stage confirmed yet".

**AC8:** Given a recorded hash that equals the hash of the file now in force, When the view is opened, Then the hash line shows it as the last recorded hash.

**AC9:** Given a recorded hash that differs from the file now in force, When the view is opened, Then the view says the file changed since the last confirmation and shows both hashes.

**AC10:** Given a product with no file or no connected repository, When the view is opened, Then it shows the platform values only with the gac-s10b2 notice and no empty organisation column.

**AC11:** Given an unreadable or malformed state, When the view is opened, Then it shows the platform values only, labelled as the platform's own and not as in force, with the gac-s10b2 notice.

**AC12:** Given an acceptance criteria minimum of 10 or more, When the view is opened, Then it shows a notice that a story needs that many acceptance criteria to pass and that stories below it will fail.

**AC13:** Given a Given/When/Then minimum above the acceptance criteria minimum, When the view is opened, Then it shows the gac-s10a rejection that says the value can never be met.

**AC14:** Given a corrupt `governance/platform-floors.json`, When the view is opened, Then it shows the platform fault notice naming the floors file.

**AC15:** Given a corrupt `governance/check-modes.json`, When the view is opened, Then it shows the platform fault notice naming the modes file, and every stage mode is shown as `block`.

**AC16:** Given two organisations with different files, When each opens the view, Then each sees only its own settings.

**AC17:** Given `NODE_ENV=test` and no wired reader, When the view is opened, Then it shows the platform values and "Rule files are not read in test mode".

**AC18:** Given `NODE_ENV=test` and the test reader serving the fixture file, When the view is opened, Then the organisation column shows the fixture's values.

**AC19:** Given the two columns, When the page is read by a screen reader or as text, Then the headings "Platform" and "Your organisation" are text, in reading order, and no state relies on colour alone.

**AC20:** Given the view opened in the automated visual test at widths 1024, 767 and 320 pixels, When it is rendered, Then at 1024 the platform and organisation values of one setting sit on one row; at 767 and 320 the two values of each setting are stacked inside the same setting block (the second below the first, same left edge); the page has no horizontal scroll (`documentElement.scrollWidth` is not greater than `clientWidth`); and no text element overflows its box (its `scrollWidth` is not greater than its `clientWidth`).

## Out of Scope

- The state notices, recording and the refresh control (gac-s10b2); reading and caching (gac-s10b1).
- Applying settings to verdicts and modes (gac-s10c1, gac-s10c2, gac-s10c3).
- The file's own text in the view (gac-s19); editing (gac-s11, gac-s12).

## NFRs

- **Performance:** The view adds one cached read and one indexed hash query; under 100 milliseconds when cached.
- **Security:** Tenant isolation; all file-derived text escaped.
- **Accessibility:** Text headings, reading order and notices as `role="alert"` blocks; no colour-only state.
- **Audit:** The hash shown is the one recorded with results.

## Complexity Rating

**Rating:** 2
**Reason:** Display only, but with a new layout pattern, a test-mode seam and a visual test to prove.
**Scope stability:** Stable

## Review findings answered

Run 1 (`review/gac-s10c-review-1.md`): 1-H3 (AC5 data source contradicts itself, four assertions): "The view's source", AC1 to AC9 split. 1-M4 (unreadable in the view): AC11. 1-M6 (lock-out): AC12, AC13. 1-M7 (design, objective assertions): AC20 with named widths and measurable assertions, the visual test and the reviewer named. 1-L1 (rejection text): AC3, AC4. 1-L2 (one escaping function): the MC-SEC-01 bullet.
Run 2 (`review/gac-s10c-review-2.md`): 2-M3 (no query for the hash): `latestRuleFileHash` and `product_id` (gac-s10b2 AC14). 2-M4 (no test-mode seam for the visual spec): "The test-mode seam", AC17, AC18. 2-M8 (floors and modes notices never shown): "Platform faults", AC14, AC15. 2-M10 (compound ACs and size): split into one outcome per AC. Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
