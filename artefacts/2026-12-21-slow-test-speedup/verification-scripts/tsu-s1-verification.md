# AC Verification Script: The command line threshold test file runs well inside the suite time limit

**Story reference:** artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md
**Script version:** 1

## Setup

A checkout of the branch with Node and the repository's `node_modules` available (`NODE_PATH` pointing at it for a scratch clone). Run the commands from the repository root. Nothing here edits the real source files: mutations are done in a scratch clone that is deleted afterwards.

## Scenarios

1. **The run time (AC1).** First run the unchanged file once and write its time down. Then run `node tests/check-gac-s10c1b-cli-thresholds.js` three times in a row, nothing else running. Each run ends with `76 passed, 0 failed` and the longest wall time is under 30 seconds. Repeat in the orchestrator's clone. The engineering lead repeats this after the merge on the Windows machine where the file used to take 87 to 107 seconds and writes the three times in the definition of done (a post-merge check, not a build gate).
2. **Same tests (AC2).** In a scratch clone at master run the unchanged file, then the changed file; keep the lines that start with a pass or fail marker and compare the two lists. They are identical: 76 names, same order, all passing.
3. **Mutations still killed (AC3).** In a scratch clone apply each of the twelve mutations of the gac-s10c1b implementation review one at a time (single-line edits), run the changed file, and restore the source. Each is killed by at least the tests the review lists. Run them with `GAC_NESTED_CHECKS=1`. Apply M13 (change by one character the `H2 FAIL: fewer than` text in `cli-outer-loop.js`) and M14 (make `gateAdvance` return 0 before it calls `validate`); T58 fails for each. Apply M15 (make `gateAdvance` add a line to `stderr` on the passing path); T59 fails.
4. **Only the test file changed (AC4).** `git diff --name-only master...HEAD` lists the test file, the plan and the implementation review record, the other artefacts of this feature and bookkeeping state files, and nothing under `src/`, `bin/`, `scripts/`, `governance/`, `tests/fixtures/`, `.github/workflows/` or `package.json`.
5. **Nested suites off by default (AC5).** Run the file with a wrapper that logs child process starts; none of the three sibling check files starts. Run it with `GAC_NESTED_CHECKS=1`; all three start and T66 passes.
6. **The replay guard (AC6).** Read T58 and T59: the reduced state is used only around the `gateAdvance` and `advance` calls, restored in a `finally`, and guarded by an assertion that the real state file has no feature named `gac-s10c1b-replay-none`; T59's byte comparison reads the real file outside the intercept. Add that feature name to a scratch copy of the state file and confirm the guard fails.
7. **Linux and master (AC7).** In a fresh shallow clone under WSL Ubuntu run the changed file; then merge the current master into a scratch copy of the branch and run it again. `76 passed, 0 failed` both times.
8. **No frozen copies, neighbours pass (AC8).** Search the file for stored copies; there are none. Run `tests/check-gac-s10c3a-base-rules-reader.js` and `tests/check-gac-s1-check-list.js`; both pass.
9. **The whole suite sees it.** After the pull request is open, the continuous integration run's `test-results` artefact shows this file's `durationMs` well under its earlier 29043 (expected under 15000) on the runner, and no file killed by timeout.
