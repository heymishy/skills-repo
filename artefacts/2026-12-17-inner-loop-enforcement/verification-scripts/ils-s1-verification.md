# AC Verification Script: A story cannot be marked branch complete without its inner loop artefacts

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Script version:** 1

## Setup

A copy of the repository with the change, and Node. Make a spare folder to hold a test record. Commands run from the repository root.

## Scenarios

1. **Everything on record.** For a story in the pipeline state, put `<story-id>-plan.md` in its feature's `plans/` folder and `<story-id>-implementation-review.md` in `review/`, each naming the story, and write a record naming both. Run `node bin/skills validate <record> branch-complete`. It says OK.
2. **Something missing.** Remove one path and run it again. It fails and names the missing artefact.
3. **A recorded skip.** Mark that artefact skipped and add the line `Skip: <story-id> <artefact-id>, approved by <name>` to the feature's `decisions.md`. It passes and lists the skip.
4. **A mention is not a skip.** Replace that line with a sentence that only mentions the story and the artefact. It fails.
5. **Instructions refer to the loop.** Read the coding instructions block in the readiness template. It says to follow the inner loop, produce every artefact in the list, and how a skip is recorded.
6. **The skill says what to write.** Read the branch complete skill. It names the record and the gate command and points to the list.
7. **Old work is untouched.** Run `node scripts/check-pipeline-state-integrity.js`. It reports no failures.
8. **The list drives the gate.** Add a made-up artefact to the list and run scenario 1 again. It fails naming it. Undo the change.
9. **Another story's record is refused.** Run `node bin/skills gate-advance` for a different story using this record, on a throwaway copy of the repository. It refuses and writes nothing.
10. **A gate writes only its own fields.** On the same copy, run `gate-advance ... definition-complete <story> dorStatus=signed-off`. It refuses and writes nothing.
