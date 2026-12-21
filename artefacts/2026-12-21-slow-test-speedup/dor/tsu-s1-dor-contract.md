# Contract Proposal: The command line threshold test file runs well inside the suite time limit

**What will be built:** in `tests/check-gac-s10c1b-cli-thresholds.js` only: (1) the two frozen-verdict replays (T58, T59) call `gateAdvance` and `advance` with a temporary intercept of the read of `.github/pipeline-state.json` that returns the state with an empty features list, restored in a `finally`, with an assertion first that the real state file has no feature named `gac-s10c1b-replay-none`, and with the byte comparison in T59 made outside the intercept; (2) the three sibling suites in T66 run only when `GAC_NESTED_CHECKS=1`, and by default T66 asserts the three files exist; (3) if the first measurement on the slowest machine is not under 30 seconds, the shared governance file read in `buildRoot` is read and parsed once instead of for every temporary root. The test names, count and order stay as they are. Also written: the implementation plan `artefacts/2026-12-21-slow-test-speedup/plans/tsu-s1-plan.md` and the implementation review record `artefacts/2026-12-21-slow-test-speedup/review/tsu-s1-implementation-review.md` (with the timings, the mutation table and the Linux and merge results).

**What will NOT be built:** no change to `src/`, `bin/`, `scripts/`, `governance/`, `tests/fixtures/`, `.github/workflows/`, `package.json` or `CLAUDE.md`; no change to `scripts/run-all-tests.js` or its 120000 ms limit; no change to any other test file; no new test file; no test deleted, renamed, merged or reordered; no speed-up of the other slow files listed in `reference/profile.md`.

**Rule for the build:** the changed file must not freeze copies of files other stories edit. The pipeline state file, the check list, `CLAUDE.md`, skill files and the artefacts the frozen fixture names are read live in every run; the only stored data allowed is data the test itself builds (temporary roots, the reduced state derived from the live file at run time). The check that no stored copy exists is AC8.

**How each AC will be verified:** as the test plan's table, then the verification script by hand (scenarios 1 to 9). AC1 on the engineering lead's machine is run by the owner.

**Assumptions:** the owner takes the recommended answer for every confirmation in `reference/owner-confirmations.md`; the build runs in its own worktree with the repository's `node_modules` linked or installed there (never remove the link by deleting the folder it points at).

**schemaDepends:** []

**Estimated touch points:** Files: tests/check-gac-s10c1b-cli-thresholds.js, artefacts/2026-12-21-slow-test-speedup/plans/tsu-s1-plan.md, artefacts/2026-12-21-slow-test-speedup/review/tsu-s1-implementation-review.md (plus the pipeline state bookkeeping the pipeline commands write). Services: none. APIs: none.
