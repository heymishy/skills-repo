# Implementation plan: gac-s18e advisory lines for an organisation's added checks on the command line and in CI

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18e-dor-contract.md
**Date:** 2026-12-22
**Branch:** feature/gac-s18e (worktree .worktrees/gac-s18e)

The test file is `tests/check-gac-s18e-advisory-lines.js`. It is written and committed failing first (red), then each task below turns part of it green. Child process cases run `bin/skills` from a temporary install (a copy of bin, src/enforcement, src/sync and governance plus a small repository tree the test writes), never the working tree. Abbreviations: AC (Acceptance Criterion), CI (continuous integration).

## Tasks

1. **Task 1, red tests.** Write `tests/check-gac-s18e-advisory-lines.js` (T1 to T56, N1, H1 to H6 of the test plan; a few numbered cases are merged into one test where they share a fixture). Commit failing, record the red counts.
2. **Task 2, additive reader functions** in `src/enforcement/working-copy-rules.js`: `loadWorkingCopyAddedChecks(repoRoot)` and `judgeAddedCheckBytes(bytes)`, returning the reader's `addedChecks` list (empty for a missing, unreadable, malformed or version 1 file). The existing functions are not changed (H3).
3. **Task 3, advice module** `src/enforcement/added-check-advice.js`: `stageForGate`, `adviceLines` (one judge call per stage; escape; cut at 300 characters; `(blocks on the web only)` on a failing block entry; one fixed line on any fault), `adviceForCommand` (resolves the artefact as `validate` does, refuses a path outside the root, reads once as UTF-8). Pure: no environment, no network, nothing run.
4. **Task 4, CI report lines** in `src/enforcement/governance-package.js`: `reportOrganisationRules` appends the lines (prefix `ADVISORY (organisation rules): `, suffix ` (local run)` in a local run) after its own lines in the three branches that judge a valid file; its existing lines are unchanged.
5. **Task 5, wiring in `bin/skills`** (separate task, per the injectable adapter rule D37 even though no adapter is added): after `validate <artefact> <gate>` and after `gate-advance` return, write the lines to standard error after the platform's output, inside a try that prints `ADVISORY org-check: the advisory lines could not be produced`; `process.exit` keeps the platform's code. The behavioural test is a real child process: it checks the lines appear, and that the exit code and the state file bytes equal the run without the rule file (T14, T16), not that a function was called.
6. **Task 6, verify.** Run the new file and the neighbours alone (listed in the report), `node scripts/check-gate-list.js`, and the hygiene checks (`cli-outer-loop.js` and `cli-gate-advance.js` byte for byte unchanged).

## Decisions made while planning

- The gate to stage mapping is held in the advice module (not imported from the web module, which is a higher layer); T2 reads the web's `STAGE_GATES` live and asserts they agree, with `dor-signed-off` as the one extra alias.
- A message is cut so the whole line, including the fixed words that must survive (`(blocks on the web only)`, ` (local run)`), is at most 300 characters.
- A leading byte order mark on the artefact is stripped before judging, so a mark never causes a `fail`.
- `adviceForCommand` returns an empty list (reads nothing) when no entry names the stage, so a run with no rule file does no extra work.

## Files

- New: `src/enforcement/added-check-advice.js`, `tests/check-gac-s18e-advisory-lines.js`.
- Edited (additive): `src/enforcement/working-copy-rules.js`, `src/enforcement/governance-package.js`, `bin/skills`.
- Not edited: `src/enforcement/cli-outer-loop.js`, `src/enforcement/cli-gate-advance.js`, `governance/check-list.json`, `src/enforcement/tenant-rules.js`, `src/enforcement/added-checks.js`.
