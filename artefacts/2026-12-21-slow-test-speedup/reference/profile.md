# Profile: where the time goes in `tests/check-gac-s10c1b-cli-thresholds.js`, and which test files are slowest

**Date:** 2026-12-21
**Method:** a scratch copy of the test file outside the repository (the repository root path fixed at the worktree, a timer added around each test), run alone with Node on a Windows machine. The real file was not edited. Per-file durations for the whole suite come from the `test-results` artefact of a recent successful run of the pull request checks workflow (the run for the gac-s10c4b pull request, 2026-12-20, Linux runner).

## The suite limit

`scripts/run-all-tests.js` kills any test file that runs longer than 120000 ms (120 seconds) and reports the kill as a failure. Files run in a pool of about a third of the processor count, so a loaded machine slows every file at once.

## Where the 54 seconds go (this machine, alone, 76 of 76 passing)

| Test | Time | What it does |
|------|------|--------------|
| T59 (frozen replay, passing entries) | 27.5 s | calls the real `gateAdvance` once per passing entry of the frozen old-verdicts fixture, against the real repository root |
| T58 (frozen replay, failing entries) | 11.3 s | the same, for the failing entries |
| T66 (three sibling suites that run the check list) | 5.2 s | runs three other check files one after another as child processes |
| T60 (replay of `bin/skills validate`, in process) | 2.1 to 2.8 s | requires `bin/skills` afresh for every entry |
| T61 (five entries through the real `bin/skills` process) | 1.0 s | five child processes |
| N2, T68, T25, T63, T69, T56a | 0.2 to 0.6 s each | child processes and a handful of fixture roots |
| The other 62 tests | about 0.09 s each (about 6 s in all) | each builds its own temporary repository root (about 25 small files) |

T58 and T59 are 38.8 of the 54 seconds (72 percent). The cause is that the replay passes the real repository root, so every `gateAdvance` call reads and parses `.github/pipeline-state.json`, which is 2.3 MB, at least once more inside `advance()` (`cli-advance.js` line 276) and again in `findInState()` (`cli-gate-advance.js` line 33). The replay uses a story id that exists nowhere in that file (`gac-s10c1b-replay-none`), so it never needs the file's content; it needs only the answer "feature not found", and pays for the full parse on every call. The cost grows with the state file, which gains entries every day, so the file gets slower over time without anyone touching it.

The 62 small tests and the child processes cost more on Windows than on Linux because of file creation and process start cost; they are a smaller share.

## Measured effect of the planned change (scratch prototype, not committed)

With the two replays reading a reduced copy of the state (features list empty, all other top-level keys kept) through a temporary read intercept: T58 11.3 s to 1.1 s, T59 27.5 s to about 1 s, and the whole file 54 s to 18 s. Of those 18 seconds, T66 is 5.1 s; with the three sibling suites off by default the file is about 13 s here. The unchanged file takes 87 to 107 seconds on the engineering lead's machine and 99 seconds in the orchestrator's clone, against 54 seconds on this machine, so the ratio between machines is about 1.6 to 2; a 13 to 18 second run here is a 21 to 36 second run there. The acceptance criteria therefore ask for under 30 seconds alone, measured, and the plan lists a second step (building each temporary root from a cached parse of the shared governance file) if the first measurement on the slower machine is not under 30.

## What the continuous integration run shows (the real exposure)

The unchanged file took 29.0 seconds on the Linux runner in that run, the slowest file in the suite, and no file took longer than 45 seconds: the whole suite took 233.9 seconds for 960 files. The risk therefore sits on Windows and on loaded machines (the same file is 3 to 3.5 times slower on Windows), not on the Linux runner today. Files over 45 seconds on the runner: none.

The ten slowest files on the runner (candidates for the same treatment, proposed only, not in this story):

| Rank | Seconds | File |
|------|---------|------|
| 1 | 29.0 | tests/check-gac-s10c1b-cli-thresholds.js (this story) |
| 2 | 21.9 | tests/check-pcr-s1-test-runner.js |
| 3 | 20.7 | tests/check-ccb-s1-continue-bound.js |
| 4 | 18.5 | tests/check-dgn-s1-purge-reports-where-time-goes.js |
| 5 | 17.1 | tests/check-coha-s5-error-capture.js |
| 6 | 14.2 | tests/check-p3.5-validate-trace.js |
| 7 | 14.1 | tests/check-gac-s10b2b1-gates-view-notices.js |
| 8 | 12.2 | tests/check-alrf-s11-purge-e2e-tenants.js |
| 9 | 12.0 | tests/check-gac-s10b2a-rule-columns.js |
| 10 | 10.1 | tests/check-cpr-s1-csrf-persist-race.js |

At the 3 to 3.5 times Windows ratio, files at 17 seconds or more on the runner (ranks 1 to 5) are the ones that could approach 60 to 100 seconds on Windows, and rank 7 matches the 44 to 57 seconds the engineering lead measured for the gac-s10b2b1 file. Whether the Windows machine times for ranks 2 to 5 are worth a follow-up story is an owner confirmation (C4 in `owner-confirmations.md`).
