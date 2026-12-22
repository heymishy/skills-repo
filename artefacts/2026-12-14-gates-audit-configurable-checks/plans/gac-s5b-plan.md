# Implementation plan: gac-s5b (mark a piece of work's status on the diagram, select a gate on it, link it from every stage screen)

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5b.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s5b-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s5b-dor-contract.md
**Branch:** feature/gac-s5b (worktree .worktrees/gac-s5b, from origin/master 97bdc1af2)
**Author:** Claude Code build agent (AI assistant). Not independently reviewed.

## Order of work

The definition of ready (warning W-SIZE) names the natural cut: the marks (AC1 to AC5 and AC9) first, then the link (AC6 to AC8). Both are in this plan; the marks are built, tested and committed before the link is started.

## Tasks

1. **Red first.** Write `tests/check-gac-s5b-work-picture.js` (plain Node) and `tests/e2e/gac-s5b-work-picture.spec.js` (Playwright) as in the test plan; list the spec once in `tests/e2e/capability-matrix.json`. Commit them failing and record the red counts below.
2. **Marks module work (`modules/work-status.js`).** Add `MARKS` (a shape name for every phrase of `VOCABULARY`), `statusLink(journeyId)`, a results block for one stage, and an optional second argument to `renderWorkStatus` that places extra markup before the ordered list.
3. **Drawing (`modules/gates-svg.js`).** `drawWide(picture, status)` and `drawNarrow(picture, status)`: with no status the output is unchanged. A mark is a shape plus the phrase as a text node in a small label under the stage. A key function lists every shape with its phrase. Mark styles are a separate exported string used only by the work page.
4. **Work page (`routes/gates.js`).** The work page draws both pictures with marks, the key, the legend, takes `?gate=<id>` (matched against the picture's own gate ids, the panel and the stage's results block under it, or the existing gate-not-found notice), and the Escape script takes a return address (default `/gates`). Gate links on the work page point at the work address.
5. **Run the marks tests and every neighbour; commit and push the marks (clean boundary).**
6. **The link (AC6 to AC8).** `statusLink` called once in each of the three navigator bars (two in `routes/journey.js`, one in `routes/skills.js`) and in `renderGateNotice` (third argument, the journey id; `handleGetGateNotice` passes it). In `routes/journey.js` the edits are made inside existing lines so that no line number cited by `governance/check-list.json` moves; the citations are checked with `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js`.
7. **Run neighbours again (about 20 files that drive the three pages), design tokens check, capability matrix check; push.**

## Wiring note (injectable adapter rule)

No new injectable adapter is introduced; `statusLink` is a pure function exported from `modules/work-status.js` and called through the module object (so a test can replace the export with a spy).

## Red counts

Node file tests/check-gac-s5b-work-picture.js: 29 tests, 6 pass today (T13, T14, T26 and T29 to T31 are regression guards that pass before any edit) and 23 fail (red). Browser spec tests/e2e/gac-s5b-work-picture.spec.js: 11 cases, 10 fail (all the cases that need the new render function and marks) and 1 passes (R4, a guard on the plain gates page). T15 is run by the verification script and T28 (design tokens against origin/master) is run by hand, not as a test, because a test that compares a file with origin/master goes stale.

## Final counts and timings

Node file tests/check-gac-s5b-work-picture.js: 29 passed, 0 failed, about 0.6 seconds alone. Browser spec tests/e2e/gac-s5b-work-picture.spec.js: 11 passed (E1 to E7, R1 to R4), about 11 seconds, Windows Chromium only. Neighbours run alone, all exit 0: 72 files that drive the pages (listed by search for the stage handlers, navigator bars, gates view and picture code), each 0 to 9 seconds, plus check-gac-s18c, s20, s10b1c1, lpw-s2-capability-matrix, gac-s1-check-list (56 passed) and scripts/check-gate-list.js (124 entries match). check-design-tokens with --base origin/master passes for all six edited source files. journey.js was edited inside existing lines, so no cited line number moved.

## Deviations

- T28 (design tokens against origin/master) is a command run by hand, not a test in the file, to avoid a comparison with origin/master going stale. T15 is run by the verification script.
- On the work page the pictures use data-picture-stage instead of data-stage so each stage is found once on the page (the existing gac-s5a tests read the first data-stage match); the plain gates view is unchanged.
- When a status is given the wide picture is 25 pixels taller and the narrow track rows 30 pixels taller, to make room for the marks. Some wide marks are placed away from the default spot (table WIDE_MARK_AT); a long phrase can still cross a line in the dense wide picture. Owner visual review advised.
