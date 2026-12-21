## Test Plan: The command line threshold test file runs well inside the suite time limit

**Story reference:** artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

The change is to a test file, so no new test file is written (a new check script would itself need a story). The tests of this story are nine verification checks, each a command a person or the coding agent runs against the changed file and records in the implementation review record `review/tsu-s1-implementation-review.md`. Scratch scripts for timing, mutation runs and the Linux clone live outside the repository and are deleted afterwards. The 76 existing tests are the regression guard: the changed file must still print `76 passed, 0 failed`. The checks are written to fail on the unchanged file where they can (T1 fails today: over 50 seconds on the profiling machine; T5 fails today: the nested suites always run).

Line endings: any check that reads a source file normalises `\r\n` to `\n` first, because `cli-gate-advance.js` and `governance/check-list.json` are CRLF files and a multi-line mutation does not apply otherwise (the lesson recorded in the gac-s10c1b review). Mutations are single-line replacements.

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: first run the unchanged file once and record its time; then run `node tests/check-gac-s10c1b-cli-thresholds.js` alone three times with a stopwatch (a scratch script measuring wall time with Node start-up) on the profiling machine and in the orchestrator's clone; the engineering lead's machine is a post-merge check, not a build gate | each run prints `76 passed, 0 failed`; the longest on each machine is under 30 seconds (fails today: the unchanged file takes 54 seconds on the profiling machine) |
| AC2 | T2: run the unchanged file (from master, in a scratch copy of the repository at master) and the changed file, keep only the lines starting with a pass or fail marker, and compare the two lists | identical lists of 76 names in the same order, all passing; T66 is the one accepted change of default meaning (passes today; guards that no test was renamed, merged, dropped or reordered) |
| AC3 | T3: apply mutations M1 to M12 one at a time (each a single-line source edit described in the gac-s10c1b implementation review, source restored by `git checkout` of the source file in the scratch clone after each run) and run the changed file with `GAC_NESTED_CHECKS=1`; run the unchanged file under the same mutation for the two open-ended rows (M8, M10) and compare killer sets; then M13 (one character changed in the `H2 FAIL: fewer than` text in `cli-outer-loop.js`), M14 (`gateAdvance` returns 0 before `validate`), M15 (`gateAdvance` adds a line to `stderr` on the pass path) | all twelve of M1 to M12 are killed by at least the tests the review lists for each (a mutation that no longer applies is listed with the reason); M13 and M14 fail T58; M15 fails T59 |
| AC4 | T4: `git diff --name-only master...HEAD` in the branch | the test file, `plans/tsu-s1-plan.md`, `review/tsu-s1-implementation-review.md` and the other artefacts of this feature folder, plus the pipeline state and workspace bookkeeping files the pipeline itself updates; nothing under the excluded folders |
| AC5 | T5: run the changed file with no switch and read the child-process list (a scratch wrapper that logs `child_process.spawn` and `spawnSync` arguments); run it again with `GAC_NESTED_CHECKS=1` | with no switch none of the three sibling files is started and T66 passes; with the switch all three are started and T66 passes (fails today: they always run) |
| AC6 | T6: read the changed replays; run the changed file with the read intercept's reduced state replaced for one run by one that holds a feature named `gac-s10c1b-replay-none` (a scratch edit) | the guard assertion fails in that run (it names the feature; the guard checks both `slug` and `id`); the intercept is removed after the run even when an assertion fails (a scratch run in which T58 is made to throw shows `fs.readFileSync` restored for the next test); T59 compares real state file bytes read outside the intercept |
| AC7 | T7: in a fresh shallow clone on Linux (WSL Ubuntu, Node and git there, `NODE_PATH` set to the repository's `node_modules`) run the changed file; then make a scratch merge of the branch with the current master (fetch first) and run it again | `76 passed, 0 failed` in both, each under 30 seconds on Linux |
| AC8 | T8: search the changed file for stored copies (a long literal copied from the pipeline state file, `governance/check-list.json`, `CLAUDE.md` or a skill file; a file written under `tests/fixtures/`); run `node tests/check-gac-s10c3a-base-rules-reader.js` and `node tests/check-gac-s1-check-list.js` | no stored copy; both neighbours pass unchanged |

Additional check, no AC of its own (it protects the speed-up from a stale intercept): T9: in a scratch copy, remove the `finally` that removes the intercept and confirm the following tests (T60 onwards) then fail or read the reduced state, which is why the `finally` is required by AC6.

## Coverage gaps

None for the default scope. If the owner chooses C1 option B, AC5 changes to "the three suites start when the file loads and T66 awaits them"; if C2 option B, AC6 changes to the temporary root design.

## Test Data Strategy

**Source:** the existing frozen fixture `tests/fixtures/gac-s10a-old-verdicts.json` and the live artefacts it names, read live. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T4 (nothing outside the file) and T8 (no stored copy, no fixture written). The network guard at the top of the file is kept; T68 and N2 in the file still pass.
- Performance: T1 and T7.
- Reliability: T9, and T1's three runs in a row.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The time on the engineering lead's machine cannot be measured by the coding agent | different machine | the verification script has the owner run it (AC1), and C3 has the fallback of a second speed-up step |
| M13 and M14 are new mutations without a baseline kill list | the earlier review did not aim at the replays | the check is only that T58 or T59 fails for each; the result is recorded |
