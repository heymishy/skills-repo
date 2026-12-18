# Review Report: gac-s10c2 (web modes) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 1 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 two sources of the modes file | PARTLY | "One modes source": shared `setModesPath`, `readCheckModes` keeps its shape (verified `{ modes, failedClosed, problem }`, gate-check-results.js 39 to 60) and calls `readModesFile(path, Object.keys(STAGE_GATES))`. Whether `setModesPath` resets the loader cache is not stated in gac-s10a2 (a2 5-M1), so AC6 and AC11 can depend on test order. |
| 4-M2 `rules` named earlier | RESOLVED | `runAndRecord({ ..., rules })` identical in gac-s10b1c AC1, gac-s10c1a and here. |
| 4-M3 compound ACs, five stages | RESOLVED | AC2 and AC13 split, AC8 and AC14 split, AC6 five rows. A new problem in AC6 (5-M1). |

## HIGH

None.

## MEDIUM

- **[5-M1]** C — AC6's definition-of-ready row cannot pass as written. AC6 expects "HTTP 422 with mode `block`" at each of five stages. For discovery, benefit-metric, definition and test-plan the 422 body has `mode: 'block'` (`journey.js` 2794 to 2796). For definition of ready the first 422 branch is skipped (`session.skillName !== 'definition-of-ready'`) and the refusal comes from the second call, whose body is `{ error, exitCode, detail, gateUrl, gateName }` with no `mode` (lines 2833 to 2834); AC4 of this story says so itself. Fix: for the definition-of-ready row assert the 422 and the recorded mode `block`; keep "mode `block` in the body" for the other four.

## LOW

- **[5-L1]** C — The 422 detail begins with `modeProblem` when set (line 2796); the story does not say where the problem sentence comes from once modes arrive through `rules.settings` (a `modes-unreadable` loader notice). Name it, and assert it in AC6.
- **[5-L2]** C — AC14 asserts an implementation line (`_gateRun.mode === 'block'`); test it behaviourally (the 422 and the recorded mode agree) or as a source scan.
- **[5-L3]** D — Two modules export `setModesPath` (see gac-s10a2 5-L2).

## Sizing, readiness

14 ACs, rating 2, small: one pass. Ready for /test-plan after 5-M1 and gac-s10a2 5-M1.

## Summary

0 HIGH, 1 MEDIUM, 3 LOW. **Outcome:** PASS.
