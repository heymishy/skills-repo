# AC Verification Script: A definition-of-done gate advance moves the story to the definition-of-done stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Script version:** 1

## Setup

A checkout with the change and Node. Work on a scratch copy: make a temporary folder holding a copy of `.github/pipeline-state.json` reduced to one short-track feature with one story at stage `branch-complete` and `prStatus` merged, and a copy of any passing definition-of-done artefact. Never run these commands against the real state file.

## Scenarios

1. **The stage is set with the fields.** Run the definition-of-done gate advance with `dodStatus=complete acVerified=3 releaseReady=true` and no stage. It exits 0 and the story's stage reads `definition-of-done`, `acVerified` reads as the number 3 and `releaseReady` as a true boolean.
2. **No fields.** Reset the story to `branch-complete` and run the gate advance with no fields. It exits 0 and the stage reads `definition-of-done`.
3. **A named stage still works.** Reset and run it with `stage=definition-of-done`. The result is the same and the stage is set once, with no repeated field.
4. **A wrong stage is refused.** Reset and run it with `stage=branch-complete`. It exits 8 with the "does not write" message and the story file is unchanged.
5. **A failed validation writes nothing.** Break one acceptance criterion row in the artefact copy and run it with no stage. It fails and the story is unchanged. Repeat with `prStatus` set to `open`.
6. **Other gates are unchanged.** Run the branch-complete gate advance with a valid record and no stage. The stage does not change; run it again naming `stage=branch-complete` and it does. Read the change in `cli-gate-advance.js` and confirm the default is conditioned on the definition-of-done gate name alone.
7. **The skill says so.** Read the state update section of the definition of done skill. It shows the gate advance call with the dated feature slug, says the gate sets the stage, and still lists the other fields.
8. **Nothing else broke.** Run the six existing gate-advance test files named in the story and `node scripts/check-pipeline-state-integrity.js`. All pass.
