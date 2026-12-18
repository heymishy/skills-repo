# Review Report: gac-s10a2 (platform floors, validator settings, frozen fixture) — Run 5 (narrow verification)

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a2.md`
**Date:** 2026-12-18
**Outcome:** PASS (0 HIGH, 2 MEDIUM)

## Run 4 findings: status

| Run 4 finding | Status | Evidence |
|---|---|---|
| 4-M1 fixture hashes differ on Windows and Linux | PARTLY | Fixture bullet now hashes BOM-stripped, LF-normalised text with `hashRuleText`, but gac-s10a1 never defines that export (5-M2). |
| 4-M2 platform files anchored at the checkout being judged | RESOLVED | "Where the platform files are read from": module-derived directory, `setPlatformDir`, cached once, AC15, one `setModesPath` seam. Residual: the cache is not tied to the seam (5-M1). |
| 4-M3 stage list for `readModesFile` | RESOLVED | `readModesFile(path, stageNames)`, `STAGE_NAMES`, `readCheckModes` passes `Object.keys(STAGE_GATES)`, AC16 compares the lists. (Same bullet still writes `readModesFile(path)`, 5-L1.) |

## HIGH

None.

## MEDIUM

- **[5-M1]** C / E — The loader is "read once per process and cached", but the seams that tests use change what it must read. `tests/check-gac-s4-web-check-results.js` line 384 calls `setModesPath` with a different file at different points of one process; the story does not say `setModesPath` and `setPlatformDir` clear the cache (only `resetPlatformCache()` does). Scenario: one test sets a missing modes file, the next sets a valid one, the loader still serves the first result, so AC3 of this story and AC6 and AC11 of gac-s10c2 pass or fail depending on test order. Fix: state that both setters reset the cache, and add a one-line assertion.
- **[5-M2]** C — AC13 and the fixture depend on `hashRuleText` from gac-s10a1, which does not define it (see gac-s10a1 5-M1). Fix lives in gac-s10a1; until then the dependency is unmet.

## LOW

- **[5-L1]** C — The fail-closed bullet says both `readModesFile(path, stageNames)` and `readModesFile(path)`; AC15 says the loader runs "with that directory as `repoRoot`" but `loadPlatformFloors()` takes no root, so the AC is only meaningful through `validate(..., repoRoot)`; reword to that.
- **[5-L2]** C — Two modules export `setModesPath` (this story's `platform-floors.js` and the existing one in `gate-check-results.js`). Say the latter delegates to the former, so there is one stored path.
- **[5-L3]** D — A `settings` value that is invalid becomes the last resort 3 even when the platform floor is 5 (AC9, stated). That is a way below a raised floor; it is guarded by "no caller may pass anything except values from the result" only. Consider returning the loader's floor instead of the constant; owner-visible, not a defect against the NFR as written.

## Sizing, readiness

16 ACs plus a fixture generator and check-list edits: heavy but one pass if the generator and first fixture commit precede any source edit (as stated). Ready for /test-plan after 5-M1 and the gac-s10a1 export (5-M2).

## Summary

0 HIGH, 2 MEDIUM, 3 LOW. **Outcome:** PASS.
