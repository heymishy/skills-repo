# AC Verification Script: Every gate advance moves the story or feature to the gate's own pipeline stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Script version:** 2 (widened to all seven gates)

## Setup

A checkout with the change and Node. Work on a scratch copy: make a temporary folder holding a copy of `.github/pipeline-state.json` reduced to one short-track feature with one story, a copy of any passing artefact for the gate being tried, and run the command with that folder as the repository root through the test seam or a scratch clone. Never run these commands against the real state file.

## Scenarios

1. **Definition of done.** With the story at `branch-complete` and `prStatus` merged, run the definition-of-done gate advance with `dodStatus=complete acVerified=3 releaseReady=true` and no stage. It exits 0, the story's stage reads `definition-of-done`, `acVerified` is the number 3 and `releaseReady` a true boolean.
2. **Each other gate defaults its pinned stage.** For each of `discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off` and `branch-complete`, run it with one harmless field and no stage on a state that satisfies its sequencing rule. The feature stage reads `discovery`, `benefit-metric` or `definition` for the first three; the story stage reads `test-plan`, `definition-of-ready` or `branch-complete` for the rest.
3. **No fields.** Reset and run each gate with no fields. Each exits 0 and writes its stage, where before it exited 8 with the usage text of `advance`. A call with the story id left out still exits 8 with the usage text of `gate-advance`.
4. **A named stage is kept.** Run each gate with a stage named in the short spelling, then in the gate-name spelling, then both. The stage is exactly what was named and no field repeats.
5. **A wrong stage is refused.** Run each gate with a stage from another gate. It exits 8 with the "does not write" message and the file is unchanged.
6. **A failed check writes nothing.** For each gate, run it with a missing artefact path, then (for the four gates with a sequencing rule) with a state that does not meet the rule. It fails and the file is unchanged.
7. **Read the code.** Confirm no line was inserted above line 221 of `cli-gate-advance.js` (the check list cites lines up to 221). Open the change in `cli-gate-advance.js`. The helper is called once, after validation, and the table has seven entries matching the story's table. The allow-list, the validators, `gate-map.js` and `advance()` are untouched.
8. **Real vocabulary.** In a scratch clone of the repository, advance a scratch feature through the three feature-level gates with no stage, then run `node scripts/check-pipeline-state-integrity.js` there (it reads the repository's own state file, so never run it with a scratch edit in the real checkout); it passes. Compare each pinned value with the stage list in the pipeline visualiser.
9. **Existing callers still pass.** Run `check-cdg7-gate-advance.js`, `check-gav-s1-gate-advance-validation.js`, `check-css-s1-gate-advance-integration.js`, `check-css-s3-last-synced-bookkeeping.js`, `check-css-s4-gate-vocabulary.js`, `check-ils-s1-inner-loop-record.js`, `check-gac-s10c1b-cli-thresholds.js` and every other test file that calls `gateAdvance` or reads the governance check list citations (found by search), plus `scripts/check-gate-list.js`, one by one. All pass; the only edited assertion is T59 of the last one (a no-field call), which still asserts the state file is untouched.
10. **The skill and the usage text say so.** Read the state update section of the definition of done skill: it shows the gate advance call with the dated feature slug, says the gate sets the stage, and still lists the other fields. Run `node bin/skills` with no arguments and read the gate-advance usage line: it says the stage is written when none is named.
