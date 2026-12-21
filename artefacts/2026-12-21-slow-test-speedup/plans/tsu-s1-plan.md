# Implementation plan: tsu-s1 command line threshold test file speed-up

**Story:** artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md (short track). **Branch:** feature/tsu-s1 in the worktree .worktrees/tsu-s1. **Touchpoints (the contract names exactly three):** tests/check-gac-s10c1b-cli-thresholds.js, this plan, and review/tsu-s1-implementation-review.md.

A speed-up has no new failing test. The failing evidence ("red") is the measured baseline of the unchanged file (above 30 seconds alone) and the mutation set; "green" is the same 76 test names passing in under 30 seconds with every mutation still killed.

## Task 1: measure the baseline (no file change)

Run the unchanged file alone with `NODE_PATH` set to the main checkout's `node_modules` (no `npm ci` in the worktree), record wall time and keep the list of pass and fail marker lines for the names comparison. Expected: `76 passed, 0 failed`, over 50 seconds.

## Task 2: replays read a reduced state (owner confirmation C2 option A)

In `tests/check-gac-s10c1b-cli-thresholds.js` add one helper, `withReducedState(fn)`, before test T58. It reads the real `.github/pipeline-state.json` once, asserts that no feature has `slug` or `id` equal to `gac-s10c1b-replay-none` (the guard), builds the same state with an empty features list, and replaces `fs.readFileSync` for the duration of `fn` so that only a read of that exact resolved path returns the reduced text (a string when an encoding is given, a Buffer otherwise) and every other read passes through unchanged. The original function is restored in a `finally`. T58 wraps its loop of `gateAdvance` calls; T59 wraps its `advance` and `gateAdvance` calls and keeps its byte comparison of the real file outside the helper. No copy of any other file's content is stored: the reduced state is derived from the live file at run time.

## Task 3: nested sibling suites off by default (owner confirmation C1 option A)

T66 keeps its name. By default it asserts the three sibling files exist; with `GAC_NESTED_CHECKS=1` (the same switch `tests/check-gac-s10c3a-base-rules-reader.js` uses) it runs them as child processes as before.

## Task 4 (fallback, not needed): cached governance parse in buildRoot

Only if the first measurement on the slower machine is not under 30 seconds (owner confirmation C3 option A): read and parse `governance/inner-loop-artefacts.json` once instead of for every temporary root. Not taken: the measured time is about 14 seconds on this machine.

## Task 5: prove names and count unchanged

A scratch script lists the pass and fail marker lines of the baseline and of the changed file and compares them: 76 names, same order, all passing.

## Task 6: mutations

Apply M1 to M12 (the gac-s10c1b implementation review) and M13 to M15 (story AC3) one at a time as single-line edits (CRLF preserved), run the changed file with `GAC_NESTED_CHECKS=1`, restore with `git checkout -- <file>` and confirm `git status --short` is empty before the next. M8 and M10 are also run on the unchanged file to compare killer sets.

## Task 7: controls, Linux and merge

Negative control for the guard (a real state that holds the replay feature makes T58 and T59 fail); nested-switch check with a child-process log; neighbours `check-gac-s10c3a-base-rules-reader.js` and `check-gac-s1-check-list.js`; a fresh shallow clone under WSL Ubuntu merged with current master, run on Linux.

## Task 8: independent review, then push

An independent reviewer re-runs a sample of the mutations under the one-at-a-time, clean-tree rules; findings are fixed; the branch is pushed (never master, no force), no pull request is opened here.
