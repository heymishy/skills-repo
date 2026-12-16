# AC Verification Script: A story cannot be marked branch complete without its inner loop artefacts

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Script version:** 1

## Setup

A copy of the repository with the change, and Node. Make a spare folder to hold a test record. Commands run from the repository root.

## Scenarios

1. **Everything on record.** Write a record naming a real file for each inner loop artefact of a story and run `node bin/skills validate <record> branch-complete`. It says OK.
2. **Something missing.** Remove one path and run it again. It fails and names the missing artefact.
3. **A recorded skip.** Mark that artefact skipped and point to a decisions file that names the story and the artefact. It passes and lists the skip.
4. **An unrecorded skip.** Point the skip at a decisions file that does not mention the story. It fails.
5. **Instructions refer to the loop.** Read the coding instructions block in the readiness template. It says to follow the inner loop, produce every artefact in the list, and how a skip is recorded.
6. **The skill says what to write.** Read the branch complete skill. It names the record and the gate command and points to the list.
7. **Old work is untouched.** Run `node scripts/check-pipeline-state-integrity.js`. It reports no failures.
8. **The list drives the gate.** Add a made-up artefact to the list and run scenario 1 again. It fails naming it. Undo the change.
