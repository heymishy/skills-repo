## Test Plan: The assurance gate and the remaining tests find archived features, and the guard register is empty (sarm-s2c)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2c.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-23

Tests go in one new plain Node file, `tests/check-sarm-s2c-reader-merge.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. It builds throwaway repository roots in a temporary folder (an active file and an archive file) and runs `scripts/ci-state-lookup.js` and the helper scripts as child processes with that folder as the working directory; it removes the folders at the end. The workflow tests read `.github/workflows/assurance-gate.yml` live (CRLF normalised to LF) and read master's copy with `git show origin/master:` when in a git checkout (skipped with a stated reason outside one). No test freezes a copy of a file other stories edit.

Common fixture: feature `FA` (active only, in progress, `regulated` set, flat stories `FA-1`, `FA-2`), feature `FX` (archive only, definition-of-done complete, story `FX-1`), feature `FP` (in both files, archive holds `FP-2` in the `completedStories` format).

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: the regulated-flag lookup for `FA` | same value as the inline code of master's workflow gives (fails: the script does not exist) |
| AC1 | T2: branch name to feature slug for a branch naming a story of `FA` | same slug as master's inline code |
| AC1 | T3: stories of slug `FA` (flat and epic-nested) | same list as master's inline code |
| AC1 | T4: the same lookups for `FX` and for `FP-2` | results returned (the inline code returns empty) |
| AC1 | T5: auto-resolve of the most recent in-progress feature | same as the inline code on a root with only active features; an archived feature is never picked as in progress |
| AC1 | T6: unknown slug; archive absent; archive empty; archive invalid JSON | empty result, exit 0 |
| AC1 | T7: byte hashes of both files before and after every call | identical |
| AC1 | T8: the inline code is read live from master's workflow, run on the fixture, and compared with the script on the same inputs | equal for active features |
| AC1 | T9: `ci-audit-comment.js` and `extract-pr-slug.js` given the merged object versus an equivalent active-only object | same output |
| AC2 | T10: the workflow contains no read of `.github/pipeline-state.json` of its own (each of the five steps calls `scripts/ci-state-lookup.js`) | passes (fails today: five inline reads) |
| AC2 | T11: line-level comparison with master: changes only inside those five steps | triggers, permissions, `env:` blocks and every other step identical |
| AC2 | T12: the YAML parses and each changed step still has its `env:` entries and `run:` block | parses |
| AC2 | T13: no value from the pull request (branch name, body, title) is interpolated into script text in the changed steps; each is passed through `env:` or as an argument | passes |
| AC3 | T14: run each converted test of AC3 as a child process on today's master files | exit 0 |
| AC3 | T15: the same on the trial branch's two state files in a scratch copy (verification script scenario 4, also run by the owner on the full suite) | exit 0; before the change the converted ones fail there |
| AC3 | T16: source assertion that each converted test requires the loader and keeps its assertion count (counts read from master with `git show`) | loader used; no assertion removed |
| AC4 | T17: run the guard; its register and unscanned list hold no `known-pending` entry | passes |
| AC4 | T18: the guard flags no unregistered file and reports no stale entry; the sixteen files are converted or registered with class and reason | passes |
| AC5 | T19: compare the six named files with `git show origin/master:<path>` (skipped with a stated reason outside a git checkout) | identical |
| AC5 | T20: `git diff --name-only origin/master -- .github/workflows` lists `assurance-gate.yml` only | passes |
| AC6 | T21: the runner finds `tests/check-sarm-s2c-reader-merge.js` by name pattern; timing at the end of the file under 30 seconds | picked up and fast |

Test count: 21 (T1 to T21), of which 20 are automated in the unit chain and T15 is run by hand in the verification script. Every one of the six acceptance criteria has at least one test. The check that the assurance gate runs green on the pull request is a pull request check, listed in the verification script (scenario 5), not a unit test.

## Coverage gaps

- The workflow cannot be run locally; T10 to T13 assert its text and structure, and the green assurance check on the pull request is the live proof (AC2, verification script scenario 5).
- The browser spec is not in the unit chain and needs a browser; it is run by hand against a scratch copy (verification script scenario 4).
- No CSS or layout is involved.

## Test Data Strategy

**Source:** synthetic fixtures built in a temporary folder under the repository and removed at the end; the trial run uses `git show origin/chore/archive-completed-features-2026-12-23:<path>` written into a scratch copy, never into the main checkout. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T7 asserts nothing is written; T13 asserts pull request values reach the script through `env:` or arguments only.
- Performance: T4 and T5 assert the archive is read only on a miss (instrumented read); timing in T21.
- Compatibility: T1 to T3, T5 and T8 compare with master's inline behaviour.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The workflow is not run locally | needs the CI host | text tests plus the green check on the pull request |
| T15 and the browser spec are manual | need the trial branch's large files and a browser | verification script; the owner's full-suite run |
