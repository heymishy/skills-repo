# Implementation review: tsu-s1 command line threshold test file speed-up

**Branch:** feature/tsu-s1 (builder commits 2578a5152 and dde465bbf, plan 394cbc96b). **Verdict:** PASS. The independent reviewer found no HIGH or MEDIUM finding and four LOW findings; two were fixed and two are accepted (below).

## What changed

Only `tests/check-gac-s10c1b-cli-thresholds.js` (plus this record and `plans/tsu-s1-plan.md`). A helper `withReducedState` makes the replays T58 and T59 read the real `.github/pipeline-state.json` as the same state with an empty features list, after asserting that the real file holds no feature with slug or id `gac-s10c1b-replay-none` and no story with id or slug `s` (the replay's story name), and restores `fs.readFileSync` in a `finally`; each replay then asserts the original read function is back. T66 (kept name) checks the three sibling files exist unless `GAC_NESTED_CHECKS=1` is set, in which case it runs them as before. No stored copy of any other file; the reduced state is derived at run time. The fallback task (cached governance parse in `buildRoot`) was not needed.

## Timings (seconds, wall time alone, with Node start-up)

| Run | Windows (this machine) | Linux (WSL Ubuntu 22.04, shallow clone) |
|---|---|---|
| Unchanged file | 76.9 (one run, 76 of 76) | 48 |
| Changed file, first build | 14.4, 13.5, 14.2 | 5 (merged with master) |
| Changed file after review fixes | 16.8; later 22.1, 25.0, 23.5 while other Node processes (not started by this build) were running | 9 (final commit dde465bbf merged with a newer master, 76 of 76) |

Every run printed `76 passed, 0 failed`. The Windows figures are on a machine that other sessions were loading at the time; all runs are under the 30 second target. The engineering lead's own Windows run remains a post-merge check.

## Names and count unchanged (AC2)

A script compared the pass and fail marker lines of the unchanged run with three runs of the changed file: 76 names each, identical text and order, all passing. The reviewer separately confirmed the 38 top-level `test(` name lines are identical to the base commit by diff.

## Mutations (AC3), run with GAC_NESTED_CHECKS=1, source restored by `git checkout -- <file>` and `git status --short` empty after each

| Mutation | Result | Killed by |
|---|---|---|
| M1 loader read for all gates | killed | T6 to T21, T69 (review lists T6 to T17) |
| M2 settings via context | killed | T1 to T3, T21, T22, T26, T46, T50, T57, T62 to T64, T66, L2 (includes all the review lists) |
| M3 malformed falls back | killed | T36 to T44 |
| M4 unreadable falls back | killed | T33 to T35 |
| M5 advisory dropped, no-file path | killed | T47, T48, T51, T52, T55, T56 |
| M6 hash over raw bytes | killed | T26 to T31, N3 |
| M7 bin/skills ignores the file | killed | T25, T28, T29, T35, T44, T53 to T56, T56a |
| M8 lines written to streams | killed | 18 tests; the killer set of the changed and the unchanged file are identical (T23, T24, T26, T27, T30 to T32, T45 to T52, T57, T70, N3) |
| M9 decorate dropped on pass path | killed | T23, T24, T27, T45, T47, T49, T51, N3 |
| M10 read from the current directory | killed | 33 tests; killer sets of changed and unchanged file identical |
| M11 not-a-file and read-failed swapped | killed | T33, T34, T35, L1 |
| M12 refusal checked after advance | killed | T33, T34, T36 to T43 |
| M13 one character of `H2 FAIL: fewer than` | killed | T58 (also T3, T60, T66); T59 cannot catch it, as expected |
| M14 gateAdvance returns 0 before validate | killed | T58 (and 29 more, including T59) |
| M15 extra stderr line on the pass path | killed | T59 only |

All were re-run on the first build; M1, M8, M13, M14 and M15 were re-run after the review fixes with the same results. The independent reviewer re-applied four of these (M13, M14, M15, M1) plus three mutations of its own on the replay helper.

## Controls

- Guard negative control (AC6): with the replay feature added to the state the guard reads, T58 and T59 fail with `the real pipeline state holds a feature named gac-s10c1b-replay-none`.
- Nested switch (AC5): with no switch a child-process log shows none of the three sibling files started; with `GAC_NESTED_CHECKS=1` all three start and T66 passes.
- Neighbours (AC8): `check-gac-s10c3a-base-rules-reader.js` 45 passed, 0 failed; `check-gac-s1-check-list.js` 56 passed, 0 failed (Windows and Linux).
- Leak check (plan task, extra): in a scratch copy with the `finally` removed and T58 forced to fail, T59 now also fails (it did not before the review fixes).

## Independent reviewer findings

- L1 (guard did not cover the replay's story id `s`, which the validator scans for across all features): fixed, the guard now also checks that no story in the real state has id or slug `s`.
- L2 (a lost restore of `fs.readFileSync` went unnoticed): fixed, T58 and T59 assert the original read function is back.
- L3 (the Buffer branch of the intercept is not exercised, all callers pass `utf8`): accepted, kept for fidelity of the pass-through contract in the acceptance criterion.
- L4 (the guard assertion is only exercised by the scratch negative control): accepted as a precondition.

## Linux and merge with current master (AC7)

Current master (fb0cdf19d) was merged into the branch (already up to date, no conflicts). In a fresh shallow clone on Linux the changed file passed 76 of 76; a second run on the final commit (dde465bbf) merged with a newer master (the merge changed 10 other files, no conflicts) passed 76 of 76 in 9 seconds, with the two neighbours passing (45 and 56).
