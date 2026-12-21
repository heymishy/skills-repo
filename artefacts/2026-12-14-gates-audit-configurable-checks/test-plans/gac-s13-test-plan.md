## Test Plan: Declare an organisation's CI checks and show them in the gates view

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 3 (`review/gac-s13-review-3.md`; 0 HIGH; two MEDIUM answered in the story and put to the owner).

Tests are specifications written before the code. Abbreviations: AC (Acceptance Criterion), CI (continuous integration), px (pixels), REAL (real resolver and cache, reader double), B2 (the CLAUDE.md rule that every criterion only a browser rendering CSS layout can verify is classified at definition of ready). Runner: `npm test` runs `tests/check-*.js` as plain Node; Playwright specs live in `tests/e2e/`. Each file stays under about 30 seconds alone.

**Proposed test files:**
1. `tests/check-gac-s13-declared-ci.js` (new, plain Node, the shape of `tests/check-gac-s10c4b-gates-states.js`): calls `buildSettingsView` and the stage list renderer with resolved objects, and `handleGetGates(req, res, pool, deps)` with the seams `deps.resolveTenantRules`, `deps.loadPlatformFloors` and `deps.latestRuleFileHash` (a hash double returning `null`); tests marked REAL use the real resolver with a reader double.
2. `tests/e2e/gac-s13-declared-ci.spec.js` (new, Playwright), using the seam of `tests/e2e/gac-s10c4b-gates-settings-view.spec.js` (page body rendered with `renderShell` and `renderGatesBody`, served through `page.route`); added to `tests/e2e/capability-matrix.json` (lesson of gac-s10c4b).

**Fixtures:** none stored; the declared lists are built in memory (one entry of each shape; a list of twenty long entries; hostile text `</td><script>alert(1)</script>` in `description`).

## AC Coverage

| AC | Description | Tests | Type |
|----|-------------|-------|------|
| AC1 | block with name, file, job, description, word declared, statement | T1 to T6 | unit |
| AC2 | none declared sentence | T7 to T10 | unit |
| AC3 | `Declared guard` under the stage; none without `guards` | T11 to T15 | unit |
| AC4 | rejected entries shown | T16 to T19 | unit |
| AC5 | other states show nothing | T20 to T24 | unit |
| AC6 | escaped, platform lines unchanged | T25 to T27 | unit, security |
| AC7 | two organisations | T28, T29 | unit, REAL |
| AC8 | platform parts byte for byte the same | T30 to T32 | regression |
| AC9 | layout at 320, 767, 768, 1024 | E1 to E5 | automated visual test (B2) |
| AC10 | never says passed, failed or verified | T33 to T35 | unit |

## Tests

**AC1.** T1: two declared checks produce one block headed `Declared by your organisation`. T2: each row holds name, workflow file, job and the word `declared`. T3: the description appears when given and no empty description line when not. T4: the statement `These are declared in your organisation's rule file. The platform did not run or check them.` appears once. T5: the order is the file's. T6 (REAL): the same through the real resolver from a version 2 file text.

**AC2.** T7 version 2 file with no `ciChecks`; T8 empty list; T9 version 1 file holding `ciChecks` (the resolver gives `[]`); T10 state `no-file`: each shows `No continuous integration checks are declared.` and no row.

**AC3.** T11: a check with `guards: 'definition-of-ready'` shows `Declared guard: <name>` inside the definition of ready stage item, and nowhere else in the stage list. T12: two checks on one stage both show, in file order. T13: a check with no `guards` is in the block only and in no stage item. T14: the stage list's existing text for every stage is unchanged apart from the added line (compared with a render without declared checks). T15: no new SVG element or line exists in either diagram form.

**AC4.** T16: a rejected entry (a workflow file outside `.github/workflows/`) shows under `Rejected entries` with setting, value given and reason. T17: the sentence that the rest of the file applies. T18: with only rejected entries, the declared block says none declared and lists the rejections. T19: more than 20 entries show the surplus as rejected.

**AC5.** T20 to T24: states `no-repository`, `unreadable`, `malformed`, `not-read-test-mode` and no resolver answer each show neither the block nor any `Declared guard` line.

**AC6.** T25: every declared field with hostile text is escaped (`&lt;script&gt;`), none appears raw. T26: a name that looks like a platform gate (`hard-block-definition-of-ready-H4`) appears only in the declared block and no gate item changes. T27: nothing is logged (a console spy) with the file's text.

**AC7.** T28 (REAL): tenants `t-a` and `t-b` with different lists; each page holds only its own. T29: the `Declared guard` lines likewise.

**AC8.** T30: the diagram markup, the check list section and the stage list (minus `Declared guard` lines) are byte for byte the same with and without declared checks. T31: the platform column of the settings table is unchanged. T32: `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s10c4a-gates-settings.js`, `tests/check-gac-s10c4b-gates-states.js` pass unchanged (the builder runs them).

**AC9 (browser, widths 320, 767, 768, 1024 with twenty long entries; geometry assertions with a 2 px tolerance, as gac-s10c4b).** E1: at 1024 and 768 the block is a table, every cell inside the container, no horizontal overflow of the block. E2: at 767 and 320 the rows are stacked, each label visible, no overflow of the page container at 320 (container only, as accepted for gac-s10c4b). E3: the word `declared` is visible in every row at all four widths. E4: the `Declared guard` line wraps inside its stage item. E5: tab order reaches the block's content in reading order (no trap).

**AC10.** T33: none of the words `passed`, `failed`, `verified`, `running`, `ok` and no check mark glyph appears in the block (word list scan). T34: no CSS class named for success or failure is used in the block. T35: the word `declared` is present once for each entry.

## B2 classification

AC9 is layout dependent and is classified as an AUTOMATED VISUAL REGRESSION TEST: the Playwright spec `tests/e2e/gac-s13-declared-ci.spec.js` (E1 to E5). RISK-ACCEPT is not chosen. The owner's own manual 768 px structural review stays a separate recorded step as for gac-s10c4b.

## Design token check

The story adds no new colour: `node scripts/check-design-tokens.js <file> --base origin/master` runs on `src/web-ui/modules/gates-declared-ci.js` and `src/web-ui/modules/gates-settings.js` and must exit 0.

## Gaps

None.
