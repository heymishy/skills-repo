# AC Verification Script: A story cannot be marked branch complete without an inner loop record

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Script version:** 1

## Setup

A copy of the repository with the change, and Node. Make a spare folder to hold a test record. Commands run from the repository root.

## Scenarios

1. **Everything on record.** Write a record naming a real plan and review for the story and run `node bin/skills validate <record> branch-complete`. It says OK.
2. **No plan.** Remove the plan path and run it again. It fails and says the plan has no record.
3. **A recorded skip.** Mark the plan skipped and point to a decisions file that names the story and the step. It passes and lists the skip.
4. **An unrecorded skip.** Point the skip at a decisions file that does not mention the story. It fails.
5. **Instructions name the loop.** Read the coding instructions block in the readiness template. The five steps and the skip rule are there.
6. **The skill says what to write.** Read the branch complete skill. It names the record, the two paths and the gate command.
7. **Old work is untouched.** Run `node scripts/check-pipeline-state-integrity.js`. It reports no failures.
