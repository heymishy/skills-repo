# Review Report: Mark a piece of work's status on the diagram, select a gate on it, and link it from every stage screen - Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s5b.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F (applies: the story's tests drive `routes/journey`), G (applies: the tests drive `routes/skills`), H (not applicable: no `routes/journeys` file)
**Reviewer note:** The reviewer is the same AI session that wrote the story, so this is not an independent review. The check was made against the code in this worktree (master at e36b672b9): `src/web-ui/routes/gates.js`, `modules/gate-check-results.js`, `modules/gates-svg.js`, `modules/product-rollup.js`, `adapters/pipeline-state-fetch-adapter.js`, `routes/journey.js`, `routes/skills.js`, `src/enforcement/cli-gate-advance.js`, `cli-advance.js`, `.github/pipeline-state.schema.json` and the platform's own `.github/pipeline-state.json`.
**Outcome:** PASS (no HIGH findings; three MEDIUM findings to fix, all applied before run 2)

Terms: AC means acceptance criterion; GWT means Given/When/Then; ADR means architecture decision record; MC-SEC-01 is the mandatory security constraint that no user or tenant text reaches a page unescaped.

## HIGH findings - must resolve before /test-plan

None.

## MEDIUM findings - resolve or acknowledge in /decisions

- **[1-M1]** C - AC2 listed eight state phrases, but the vocabulary of gac-s5a has nine and gac-s17b adds two more (`Not recorded as passed`, `Not applicable (short track)`). A picture with no shape for a later phrase would silently drop it. Fix: AC2 now requires one shape for every phrase of the exported vocabulary and the test walks that export. Applied.
- **[1-M2]** C - AC6 said the three pages use "the same helper", which cannot be shown by looking at the page. Fix: name the helper (`statusLink(journeyId)`) and require that a spy on the export sees all three pages call it. Applied.
- **[1-M3]** D - AC3 did not say what is shown under the panel for a gate whose stage has no recorded checks (for example definition of done in the web journey). Fix: the stage's state phrase only. Applied.

## LOW findings - note for retrospective

- **[1-L1]** F, G - the tests that drive the stage review page, the stage view page and the live session page must use the shared fixtures (`tests/helpers/journey-fixture.js`, `tests/helpers/skills-fixture.js`); the test plan lists `node scripts/check-journey-fixture-usage.js` and `node scripts/check-skills-fixture-usage.js` for the new file (categories F and G are MEDIUM at most and never block).

## What was verified and holds

- The navigator bar exists three times (`routes/journey.js` lines 818 and 1112, `routes/skills.js` line 4960) and `renderGateNotice` is the page after a confirm; there is no shared helper today (searched). Naming one is what the story requires.
- `PANEL_SCRIPT` in `routes/gates.js` replaces the address with `/gates` on Escape (checked); the work page needs its own return address, and AC5 protects `/gates` from the change.
- `drawWide` and `drawNarrow` take only the picture (`gates-svg.js` lines 149 and 187); an optional second argument that, when absent, gives the same string is a checkable regression guard (AC5).
- The geometry spec can render the real functions into a fixture page as `tests/e2e/gac-s2-gates-view.spec.js` does, so no new server seed route is needed.
- `capability-matrix.json` must list every new spec (the lesson recorded for gac-s10c4b); the story's touchpoints list it.

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 4 | PASS |
| Completeness | 4 | PASS |
| Architecture fit | 5 | PASS |

## Verdict

PASS (no HIGH findings; three MEDIUM findings to fix, all applied before run 2)
