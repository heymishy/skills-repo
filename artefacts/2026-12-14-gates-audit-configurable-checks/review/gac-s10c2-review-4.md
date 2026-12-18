# Review Report: Apply an organisation's stricter stage modes on the web — Run 4

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md`
**Date:** 2026-12-18
**Categories run:** A, B, C, D, E / F — applies at /test-plan (journey.js) / G, H — N/A
**Outcome:** PASS (no HIGH; three MEDIUM)

## Review diff against runs 1 to 3

| Earlier finding | Status in run 4 |
|---|---|
| 3-M1 wrapper cannot keep the shape | Resolved in the story: `{ modes, failedClosed, problem }` kept (verified lines 39 to 60). |
| 3-M3 how the mode reaches the code | Resolved in text (`args.rules`, `outcome.mode`); the source of the modes is still open (4-M1). |
| 3-M2 compound ACs | Mostly resolved; AC2 and AC8 still hold two outcomes (4-M3). |
| 3-L1 AC8 cannot fail | Resolved (AC10 labelled a regression guard). |
| 3-L3 name the file path | Resolved (AC11). |
| 2-M7 422 versus 502 | Resolved. Verified the 422 wording at `journey.js` line 2795 and that the relay passes a 422 body through, so the board shows `Advance failed: <detail>`. |

## HIGH findings

None.

## MEDIUM findings

- **[4-M1]** E — Two sources of the modes file. After this story `runAndRecord` takes `rules.settings.modes[stage]`, where the platform modes inside `settings` come from the loader of gac-s10a2 (a path derived from a root), and falls back to `readCheckModes()` only when `settings` is null (which never happens once refused states are excluded). The existing tests inject modes with `setModesPath` (for example `tests/check-gac-s4-web-check-results.js` line 384), which affects only `readCheckModes`. So AC6 ("modes file missing or one invalid value: every stage blocks") and AC11 ("asserted against that file path") cannot both use the existing seam, and the "one reader" claim is not met at runtime. Fix: one path source, either the loader honours `setModesPath` or `readCheckModes` is called to produce the platform modes the resolver passes in. Also see gac-s10a2 4-M2 on the platform location.
- **[4-M2]** C — `args.rules` is introduced here but gac-s10c1a and gac-s10b1c must name it first (they build earlier). Cross-check the names when those are edited.
- **[4-M3]** C — AC2 asserts two things (stage recorded complete; the detail wording) and AC8 two comparisons (recorded mode equals `outcome.mode` and equals the mode the 422 branch acted on). AC6 hides five stage outcomes in "every stage"; make it a five-row table. AC4 repeats gac-s10a1 AC3 at the surface, which is fine, but its refusal at definition of ready comes from the second call, not from mode; say so.

## LOW findings

- **[4-L1]** C — `renderGateNotice` says "This stage only warns, so you can continue"; unaffected, but check it is never shown for an organisation `block` (the 422 path precedes it).
- **[4-L2]** D — AC9 and the board: passes through the 422 body (verified); good contrast with gac-s10b1c.
- **[4-L3]** D — AC3 needs two tenants with two journeys and two reader results; list the fixtures.
- **[4-L4]** B — The offer to fold into gac-s10c1a is sound; keep separate for review as stated.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 5 | PASS |
| AC quality | 3 | PASS at the threshold |
| Completeness | 4 | PASS |

## Feasibility, sizing, isolation

Small and feasible (about 12 ACs, rating 2). Tenant isolation rides on the resolver; AC3 tests it. A file cannot lower a mode (gac-s10a1 AC3).

## Readiness for /test-plan

Ready after named edits: 4-M1, 4-M2, 4-M3.

## Summary

0 HIGH, 3 MEDIUM, 4 LOW. **Outcome:** PASS.
