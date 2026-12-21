# Implementation plan: gasb-s1 (every gate advance writes the gate's own pipeline stage)

**Story:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan:** artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md
**Contract:** artefacts/2026-12-21-gate-advance-stage-bug/dor/gasb-s1-dor-contract.md
**Date:** 2026-12-21

## Tasks

1. Write `tests/check-gasb-s1-gate-advance-stage.js` and record the failing (red) run below. Done first, committed before any source edit.
2. In `src/enforcement/cli-gate-advance.js`: add a frozen table `GATE_STAGE` and the pure helper `stageDefaultFields(gateName, rawFields)` after the end of `gateAdvance()` (nothing inserted above line 221, because `governance/check-list.json` cites lines up to 221); change the one `advance(...)` argument so it is `stageDefaultFields(gateName, rawFields || [])`; export the helper; add the usage words on the existing single `USAGE` line.
3. Add the same words to the gate-advance usage line in `bin/skills` (edited in place).
4. Add a paragraph inside the existing `## State update` section of `skills/definition-of-done/SKILL.md` showing the gate-advance call with the dated feature slug (placed after the timing text so the timing test still passes).
5. Update test T59 of `tests/check-gac-s10c1b-cli-thresholds.js` (the only existing assertion changed): compare with `advance` called with the defaulted fields, and keep the nothing-written assertion.
6. Run the files named in the build instruction one by one and record the results.

## Red run (before any source edit)

`node tests/check-gasb-s1-gate-advance-stage.js`: 40 passed, 38 failed (0.8 s). The 40 passing are the guard tests that already hold today (refusals and nothing-written cases, unmet sequencing, missing artefact, runner registration); the 38 failing cover the missing helper, the missing default at all gates, the vocabulary check against the table, and the skill text and usage phrases.

Note: the test plan says the missing-argument message "starts with" `Usage: skills gate-advance`; the real message starts `Missing required argument(s). Usage: skills gate-advance ...`, so the test (T2m) checks that it contains the usage text.
