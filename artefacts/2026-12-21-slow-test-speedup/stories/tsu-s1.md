## Story: The command line threshold test file runs well inside the suite time limit

**Story ID:** tsu-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have `tests/check-gac-s10c1b-cli-thresholds.js` finish in under 30 seconds on its own, with all 76 of its tests kept (T66 being the one accepted change of default meaning)**,
So that **the suite does not fail by timeout (the runner kills any file after 120 seconds) on a Windows machine, a loaded machine or a slower runner**.

## Benefit Linkage

**Metric moved:** Metric: run time of `tests/check-gac-s10c1b-cli-thresholds.js` alone. Baseline: 87 to 107 seconds on the engineering lead's Windows machine, 99 seconds in the orchestrator's clone, 54 seconds on the profiling machine, 29.0 seconds on the Linux runner (`reference/profile.md`). Target: under 30 seconds alone on each of those machines except the runner, and no suite failure from a timeout of this file.
**How:** the two frozen-verdict replays (T58, T59) are 72 percent of the time because each call parses the 2.3 MB pipeline state file; they run against a reduced copy of the state instead, and the three nested sibling suites (T66) run only when asked.

## Architecture Constraints

- Test file only: the one file named above changes. No change to `src/`, `bin/`, `scripts/`, `governance/`, `tests/fixtures/`, `package.json` or any workflow (ADR-011, architecture decision record 11, artefact-first: this story is the chain for the change).
- Plain Node with no new dependency, as the file is today; the file keeps working on Windows and Linux and on a CRLF checkout.
- The replays keep judging the live frozen fixture and the live artefacts it names; no copy of a file that other stories edit is stored in the test file or beside it (the pipeline state file, the check list, `CLAUDE.md`, skill files and the artefacts the fixture names are read live). The earlier speed-ups in `tests/check-gac-s10c3a-base-rules-reader.js` (commit 8c1716e95) are the model.
- Public repository: wording in code and artefacts stays generic.

## Dependencies

- **Upstream:** None. The file was merged in pull request 1212 (gac-s10c1b).
- **Decisions:** `decisions.md` and `reference/profile.md` in this feature folder.
- **Downstream:** none. `tests/check-gac-s10c3a-base-rules-reader.js` already nests this file only when `GAC_NESTED_CHECKS=1`.

## Acceptance Criteria

**AC1:** Given the changed file and the unchanged file run once alone on the same machine in the same session (the unchanged time is recorded first in the implementation review record), When the changed file is run alone three times in a row on the profiling machine and again in the orchestrator's clone (`node tests/check-gac-s10c1b-cli-thresholds.js`, wall time including Node start-up), Then it prints `76 passed, 0 failed` each time and the longest run on each machine is under 30 seconds; the engineering lead's Windows run is a separate post-merge check with its own pass line in the definition of done (the build cannot fail on it) and the Linux runner is not part of this AC.

**AC2:** Given the unchanged and the changed file, When each is run alone and its pass or fail marker lines are listed, Then the two lists are identical: the same 76 test names in the same order, every one passing, so no test was deleted, renamed, merged or reordered. The one accepted change of meaning is T66 (default: the three sibling suites exist; with `GAC_NESTED_CHECKS=1`: they run and pass), kept by owner confirmation C1; its name is left as it is.

**AC3:** Given the twelve mutations the gac-s10c1b implementation review used (M1 to M12 in `artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c1b-implementation-review.md`), When all twelve are applied one at a time to the source in a scratch clone and the changed file is run with `GAC_NESTED_CHECKS=1` (so T66 can kill as it did), Then each is killed by a set of tests that includes every test the review names for it (for the two rows ending in "and more", M8 and M10, the killer sets of the unchanged and the changed file are recorded side by side and the changed file's set must contain the unchanged file's), and the source is restored after each run; a mutation that no longer applies to current source is listed with the reason. And When three further mutations aimed at the replays are applied (M13: in `src/enforcement/cli-outer-loop.js` change by one character the text `H2 FAIL: fewer than` printed for a failing definition-of-ready check; M14: make `gateAdvance` return exit code 0 before it calls `validate`; M15: make `gateAdvance` add one extra line to `stderr` on the passing path), Then T58 fails for M13 and M14 and T59 fails for M15 (T59 cannot catch M13 or M14, and this is recorded). The reduction itself is checked by AC6's guard and its negative control.

**AC4:** Given the change is ready, When the list of changed files against master is read (`git diff --name-only`), Then it holds the test file, the plan `plans/tsu-s1-plan.md` and the review record `review/tsu-s1-implementation-review.md` in this feature folder, the other artefacts of this feature (the story, test plan, definition of ready, definition of done) and the pipeline bookkeeping files the pipeline commands write, and nothing under `src/`, `bin/`, `scripts/`, `governance/`, `tests/fixtures/`, `.github/workflows/` or `package.json`.

**AC5:** Given the changed file, When it runs with no environment switch, Then it does not start the three sibling check files (`check-gac-s1-check-list.js`, `check-gav-s1-gate-advance-validation.js`, `check-cli-outer-loop.js`), and test T66 still passes by asserting they exist; and When `GAC_NESTED_CHECKS=1` is set, Then T66 runs the three files nested and passes (the switch name matches the one in `check-gac-s10c3a-base-rules-reader.js`).

**AC6:** Given the replays T58 and T59, When they run, Then the real `.github/pipeline-state.json` is read in full only by assertions that need its bytes (T59 compares those bytes before and after and they are identical), the reduced state is used only for the calls to `gateAdvance` and `advance` that need the answer "feature not found", and the test first asserts that the real state file holds no feature whose `slug` or `id` is `gac-s10c1b-replay-none`, so the reduced state gives the same answer the real one would (negative control: with that feature added to a scratch copy of the state the guard fails); the intercept passes every other read through unchanged and honours the encoding argument; the intercept is removed after every replay, including when an assertion fails.

**AC7:** Given a fresh shallow clone of the branch on Linux (the orchestrator's Ubuntu under WSL, with `NODE_PATH` pointing at the repository's `node_modules`), and a merge of the branch with the current master, When the changed file is run in each, Then it passes 76 of 76 in each (the merge is made in a scratch clone and then discarded).

**AC8:** Given the changed file, When it is searched for stored copies of files other stories edit (a stored copy of pipeline state, the check list, `CLAUDE.md`, a skill file or an artefact the fixture names), Then none is found and every such file is read live; and When the nearest neighbours that depend on this file (`tests/check-gac-s10c3a-base-rules-reader.js`, `tests/check-gac-s1-check-list.js`) are run, Then they pass unchanged.

## Out of Scope

- Speeding up any other test file, including the files listed in `reference/profile.md` (proposals only, see owner confirmation C4).
- Raising the suite's 120000 ms limit or changing `scripts/run-all-tests.js`.
- Changing what any test asserts about the product (no source behaviour changes).
- Changing the test runner's concurrency.
- Lowering the cost of the 62 small tests beyond a cached parse of shared governance files, unless the first measurement on the slower machine is not under 30 seconds.

## NFRs

- **Security:** no new path, shell call or network use; the network guard at the top of the file stays; temporary folders are still removed at exit.
- **Performance:** the whole file under 30 seconds alone (AC1).
- **Reliability:** no new timing dependency; no test depends on another test's side effect beyond what exists today.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable for the default scope, unstable if C1 or C2 are answered differently; the owner confirmations in `reference/owner-confirmations.md` are unanswered, and the definition of ready requires answers to C1 and C2 (or an explicit deferral) before sign-off.
