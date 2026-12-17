# Implementation plan: wfh-s1 workflow input hardening

Story: artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md. Test plan: test-plans/wfh-s1-test-plan.md. Contract: dor/wfh-s1-dor-contract.md. Worktree: .worktrees/wfh-s1 (branch feature/wfh-s1). Model class for every task: balanced.

Approach: values from events and earlier steps are passed to scripts through environment variables instead of being substituted into script text.

Files: the two workflow files named in the contract, and the new test (tests/check-wfh-s1-workflow-input-hardening.js). Existing tests that read the workflows are edited only if one needs it to keep passing.

## Task 1 - Test helpers (RED scaffold)
Create the new test with a line-based reader that finds each step, its `env:` entries and its script. It handles block scalars, single-line values, quoted strings and CRLF. Add the self-check for the scan (a sample workflow that still substitutes a value must be reported). Run the new test. Expect the self-check and reader tests to pass.

## Task 2 - Structure and scan tests (AC1, AC4) - RED
Add tests that each changed step sets its values under `env:`, reads them as variables, and has no substituted value, plus the scan of every file under .github/workflows/. Run: expect failures on the unchanged workflows.

## Task 3 - Behaviour tests (AC2, AC3) - RED where needed
Extract the real scripts and run them with bash in a temporary folder with a stub output file, with ordinary and with special-character values. Expect the special-character cases to fail on the unchanged workflows.

## Task 4 - First workflow file (GREEN)
Pass the values the script uses through the step's `env:` and read them as quoted variables. Step name, order, condition and outputs unchanged. Run the new test.

## Task 5 - Second workflow file (GREEN)
Do the same for the steps that use values from events. Checkout inputs unchanged. Run the new test.

## Task 6 - Regression run (AC5)
Run the existing tests that read the workflows, the two tests that name them, and the check list, lint and pipeline state integrity checks.

## Task 7 - Commit
Stage the named files only and commit with the agreed message.

## Added scope (second commit): earlier steps' values and wider scan (AC6, AC7, AC8)

## Task 8 - Widened scan and behaviour tests (RED)
The scan is widened: the reader also covers flow-style steps, multi-line quoted and plain values, `with:` entries and github-script text. Scan expressions by reference path with an explicit allow-list (a stated reason per entry). Add sample workflows per kind of substituted value (must be reported) and per allowed kind (must not be). Add behaviour tests for the earlier steps' values, using stubs, and for a branch value starting with a dash. Run: expect failures on the current workflow.

## Task 9 - Earlier steps' values (GREEN)
Pass values from earlier steps to scripts through `env:` and read them as quoted variables (and through `process.env` in the github-script step). Fixed-word outputs, ids and shas stay as they are.

## Task 10 - End-of-options marker (GREEN)
Put `--` before the branch-name argument to the `node -e` program.

## Task 11 - Check list line numbers and regression run
The check list's pinned line numbers are re-pointed to match the changed file. Run the check list, lint and pipeline state integrity checks and the existing tests that read the workflows.

## Task 12 - Commit
Named files only.
