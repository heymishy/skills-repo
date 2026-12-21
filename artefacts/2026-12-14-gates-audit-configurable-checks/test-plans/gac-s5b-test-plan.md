## Test Plan: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s5b-review-2.md`; 0 HIGH, 0 MEDIUM). Run 1 findings 1-M1 to 1-M3 were applied to the story; 1-L1 (fixture hygiene) is carried into tests T30 and T31 below.

Tests are specifications written before the code. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), DoR (definition of ready), E2E (end-to-end, in a real browser), SVG (scalable vector graphics, the picture's format).

**Proposed test files (two new):** `tests/check-gac-s5b-work-picture.js` (plain Node, built-in `assert`, local `test(name, fn)` collector, `NODE_ENV=test` restored in a `finally`) and `tests/e2e/gac-s5b-work-picture.spec.js` (Playwright, real render functions into a fixture page, no server seed route). The Node file drives the real stage review, stage view and live session handlers, so it uses `journeyFixture` from `tests/helpers/journey-fixture.js` and `skillsFixture` from `tests/helpers/skills-fixture.js` for every request (hygiene tests T30 and T31).

**Rules that shape every test here:** live source, never a frozen copy; CRLF normalised to LF before text matching; the Node file well under 30 seconds alone (the three page handlers are the heaviest part: they are measured first); never the full suite in a worktree.

**Existing tests that must be run alone before the pull request (they drive the pages this story edits):** `tests/check-gac-s2-gates-view.js`, `tests/check-gac-s3-gate-panel.js`, `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s5a-work-status.js`, `tests/check-lpw-s2-capability-matrix.js`, and every file under `tests/` that calls `handleGetStageReview`, `handleGetJourneyStageView`, `handleGetGateNotice` or the live session page handler of `routes/skills.js` (the builder lists them with `grep -l` and runs each alone; about 20 files; a failing file is compared with current master first).

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Wide picture and track mark each stage with the list's phrase; list kept | 3 (T1 to T3) | - | - | - | - | green |
| AC2 | A distinct shape for every phrase of the exported vocabulary; phrase as text; a key | 3 (T4 to T6) | - | - | - | - | green |
| AC3 | `?gate=` selects, panel shown, this work's results under it; none for a gate with no checks | 2 (T7, T8) | 1 (T9) | - | - | - | green |
| AC4 | Unknown gate notice; Escape returns to the work address and focus | 2 (T10, T11) | - | 1 (E3) | - | - | green |
| AC5 | `/gates` unchanged: byte-identical pictures with no status; Escape still to `/gates` | 4 (T12 to T15) | - | - | - | Regression guard: passes today | green |
| AC6 | Link in the three navigator bars through `statusLink` | 1 (T16) | 3 (T17 to T19) | - | - | - | green |
| AC7 | Link on the page after a confirm | - | 2 (T20, T21) | - | - | - | green |
| AC8 | Encoded id; no link and no error without a journey id | 3 (T22 to T24) | - | - | - | - | green |
| AC9 | Wide at 1100 and over, track below, no sideways scroll at 390, phrases not clipped | - | - | 5 (E1, E2, E4 to E6) | script scenario 8 | Layout dependent: automated visual test | yellow |
| NFR | Performance (T25), security (T26 to T27), design tokens (T28), keyboard (E7), hygiene (T29 to T31) | 5 | - | 1 | - | - | green |

---

## The numbered tests

**Unit tests (`gates-svg.js` and `work-status.js`):**
- T1 (AC1): `drawWide(picture, status)` holds, for each of the 13 stages, the phrase the status gives it, as visible text.
- T2 (AC1): `drawNarrow(picture, status)` does the same.
- T3 (AC1): the page body still holds the ordered list of gac-s5a after the pictures.
- T4 (AC2): for each phrase in the vocabulary exported by `work-status.js` (the test iterates the export), the picture draws a shape marked with a data attribute for that phrase, and no two phrases share a shape name.
- T5 (AC2): the phrase is a text node in the picture, not only an attribute, in both pictures.
- T6 (AC2): the key lists every phrase of the exported vocabulary with its shape.
- T7 (AC3): `renderWorkStatus` with a gate id for a checked stage includes the panel (built by the real `buildPanel`) and, after it, that stage's results block.
- T8 (AC3): for a gate whose stage has no recorded checks the block holds the state phrase only and no check list.
- T10 (AC4): an unknown gate id gives the gate-not-found notice, no gate marked selected, and the rest of the page equal to the page without `?gate=`.
- T11 (AC4): the page script, given a work address, replaces the address with `/gates/work/<id>` and not `/gates`, and returns focus to the gate link (the script text is checked and run in a minimal DOM double that records `history.replaceState` and `focus`).
- T12 (AC5): `drawWide(picture)` and `drawNarrow(picture)` called with no status return strings equal to the strings the functions returned on master (the test stores no copy: it compares `drawWide(picture)` with `drawWide(picture, undefined)` and `drawWide(picture, null)`, and asserts that none of the phrase texts or the shape data attributes appear).
- T13 (AC5): the `/gates` page body contains no status key and no phrase.
- T14 (AC5): the script on `/gates` still replaces the address with `/gates`.
- T15 (AC5): `tests/check-gac-s2-gates-view.js` and `tests/check-gac-s3-gate-panel.js` pass (run as child processes by the verification script, not here).
- T16 (AC6): `statusLink('abc')` returns an anchor with text `Status of this work` and href `/gates/work/abc`, and no other attribute that carries user text.
- T22 (AC8): ids `a b`, `a/b`, `a"b`, `<x>` give hrefs with `encodeURIComponent` output only.
- T23 (AC8): no journey id gives an empty string.
- T24 (AC8): the helper never throws for `undefined`, `null`, a number or an object.
- T25 (NFR): drawing both marked pictures for the real list takes under 1 second.
- T26 (NFR): the gate id of `?gate=` is matched against the picture's own gate ids; an unknown value is never echoed in the page (a marker value is absent from the output).
- T27 (NFR): the ids and phrases placed in the drawing and in `aria-label` and `<title>` are escaped (a marker `"><b>` in a story id in the list does not appear in the pictures).
- T28 (NFR): `node scripts/check-design-tokens.js --base origin/master` exits 0 for each edited source file.

**Integration tests (real handlers, shared fixtures):**
- T9 (AC3): GET the work page with `?gate=<definition-of-ready rule gate id>#gate-panel` through the real handler: status 200, the panel for that gate and that work's results for the stage.
- T17 (AC6): the stage review page of a journey shows one link `Status of this work` with the right address, inside `nav.sn-bar`.
- T18 (AC6): the stage view page does the same.
- T19 (AC6): the live session page does the same; with a spy installed on the `statusLink` export, all three pages call it with the journey's id (the differentiating assertion: two journeys give two different hrefs).
- T20 (AC7): `renderGateNotice` for a warning outcome and for a not-recorded outcome includes the link, and the Continue link is unchanged; the notice route passes the journey id.
- T21 (AC7): a notice for another journey is not shown (existing behaviour) and its page has no link.
- T29 (hygiene): the fixture rule: `node scripts/check-journey-fixture-usage.js tests/check-gac-s5b-work-picture.js` exits 0.
- T30 (hygiene, review category F): the same script is run in the test as a child process.
- T31 (hygiene, review category G): `node scripts/check-skills-fixture-usage.js tests/check-gac-s5b-work-picture.js` exits 0.

**End-to-end tests (spec `gac-s5b-work-picture.spec.js`, real browser):**
- E1 (AC9): 1100 wide: the wide picture is displayed, the track is not.
- E2 (AC9): 1099 wide: the track is displayed, the wide picture is not.
- E3 (AC4): in the fixture page, pressing Escape on an open panel removes it and focus is on the gate link (the panel script is the real script).
- E4 (AC9): 390 wide: `scrollWidth <= clientWidth` for the document, with the track shown.
- E5 (AC9): 768 and 769 wide: the same.
- E6 (AC9): each phrase text element in the visible picture is not clipped (`getBBox` inside the SVG viewBox) and non-empty.
- E7 (NFR): tab order: the status link comes in the navigator bar's order, and each gate link is reachable by keyboard.

**Hygiene:** the spec is listed once in `tests/e2e/capability-matrix.json` (T-matrix, checked by `tests/check-lpw-s2-capability-matrix.js`, which the verification script runs; this is the miss recorded for gac-s10c4b).

Test count: 31 Node tests (T1 to T31 except the existing-file entry T15, which is run by script), 7 browser tests. No test freezes a copy of the pictures: the regression guard of AC5 compares calls of the same function.
