# Review Report: Apply an organisation's stricter stage modes on the web — Run 3

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c2.md`
**Date:** 2026-12-18
**Categories run:** A — Traceability / B — Scope / C — AC quality / D — Completeness / E — Architecture compliance / F — applies (edits `journey.js`; no test file yet) / G — N/A / H — N/A
**Outcome:** PASS (no HIGH; three MEDIUM)

## Review diff against runs 1 and 2

| Earlier finding | Status in run 3 |
|---|---|
| 1-M1 modes overclaimed | Resolved: "Modes apply on the web only", AC8. |
| 1-M2 refused wording, two assertions | Resolved. Verified: the 422 text `The stage is already recorded as complete; this refusal stops the move on to the next stage.` is character for character in `journey.js` (line 2796). |
| 2-M7 contradiction with production | Resolved: the web refusal here is 422 and is kept apart from gac-s10b1's 502. |
| 2-M8 two readers of the modes file | Claimed resolved; not verifiably so (3-M1). |

## HIGH findings — must resolve before /test-plan

None.

## MEDIUM findings — resolve or acknowledge in /decisions

- **[3-M1]** C / E — The "thin wrapper" cannot keep "its present return shape and its present tests". `readCheckModes(file)` returns `{ modes, failedClosed, problem }` (`gate-check-results.js` lines 39 to 60), not the `{ modes, problem }` of AC6, and takes an optional file path that tests use, while `loadPlatformFloors(repoRoot)` takes a repository root and returns `floors`, `platformModes` and notices. Also the existing function makes every stage `block` when any one stage is invalid, whereas gac-s10a says "every stage (or the stage with the bad value)". Decide: keep `failedClosed` in the shape, keep or drop the file argument (and update the tests that pass it), and state whether one bad stage blocks all stages. As written AC5 and AC6 cannot both pass.
- **[3-M2]** C — AC4 and AC5 describe implementation. AC4 holds three scenarios in one AC; AC5 asserts "through `readCheckModes` calling `loadPlatformFloors`", which is a wiring detail, not observable behaviour (assert that a corrupt modes file makes the web refuse every stage, and keep the delegation as a code review point). AC3 and AC1 each assert two things (the recorded stage and the response).
- **[3-M3]** E — What the effective mode does inside `runAndRecord` is unstated. Today `mode` comes from `readCheckModes()` inside `runAndRecord` (`modes.modes[args.stage]`); the new mode must come from the object gac-s10b1 resolved, and the same value must be recorded (AC7) and acted on at the 422 branch in `journey.js` (line 2794: `_gateRun.mode === 'block'`). Name the parameter `runAndRecord` receives and say what happens for definition of ready (the second call at line 2807 acts regardless of mode). Also say what the board relay and the notice page show for a `block` outcome. Without this the test plan cannot assert "the recorded mode equals the mode acted on".

## LOW findings — note for retrospective

- **[3-L1]** B — AC8 is about the command line and cannot fail in this story (nothing changes there); it is a regression guard. Label it so or move it to gac-s10c1b.
- **[3-L2]** D — The story offers to fold into gac-s10c1; with gac-s10c1 about to split in two, fold into `gac-s10c1a` (the web half) rather than leave a separate 10-AC story, or keep it separate and state the order (after `gac-s10c1a`).
- **[3-L3]** C — AC9 "asserted against the file and not against a copy" is the right idea; name the file path in the AC.

## Category scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS at the threshold (3-M1, 3-M2) |
| Completeness | 4 | PASS |

Category E: ADR-013 respected; one reader of the platform modes is the stated aim and 3-M1 shows it is not yet achievable as described. Category F: applies at /test-plan.

## Sizing

10 acceptance criteria: one builder and one reviewer can finish it in one pass. Keep as is after the edits, or fold into `gac-s10c1a`.

## Readiness for /test-plan

Ready after named edits: 3-M1, 3-M2 and 3-M3.

## Summary

0 HIGH, 3 MEDIUM, 3 LOW.
**Outcome:** PASS — all criteria at or above 3.
