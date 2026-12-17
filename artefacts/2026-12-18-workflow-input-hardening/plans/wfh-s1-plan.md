# Implementation plan: wfh-s1 workflow input hardening

Story: artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md. Test plan: test-plans/wfh-s1-test-plan.md. Contract: dor/wfh-s1-dor-contract.md. Worktree: .worktrees/wfh-s1 (branch feature/wfh-s1). Model class for every task: balanced.

Approach: pass values taken from pull request and push events through environment variables instead of substituting them into script text.

Files: .github/workflows/trace-commit.yml, .github/workflows/assurance-gate.yml, tests/check-wfh-s1-workflow-input-hardening.js (new). Existing tests that read the workflows are edited only if one needs it to keep passing.

## Task 1 - Test helpers (RED scaffold)
Create tests/check-wfh-s1-workflow-input-hardening.js with a line-based reader that finds each step, its `env:` entries and its `run:` block. It handles block scalars (`|`, `|-`, `>`), single-line run values, quoted strings and CRLF. Add the self-check for the scan (a sample workflow that still pastes a value must be reported). Run: `node tests/check-wfh-s1-workflow-input-hardening.js`. Expect the self-check and reader tests to pass.

## Task 2 - Structure and scan tests (AC1, AC4) - RED
Add tests for the three steps (env entry present, script reads the variable, no pasted value) and the scan of every file under .github/workflows/. Run: expect failures on the unchanged workflows.

## Task 3 - Behaviour tests (AC2, AC3) - RED where needed
Extract the three real scripts, run them with bash in a temporary folder with a stub GITHUB_OUTPUT, with ordinary and with special-character values. Expect the special-character cases to fail on the unchanged workflows (or the ordinary ones to be skipped when the script still has the placeholder).

## Task 4 - trace-commit.yml (GREEN)
Add `env: COMMIT_MESSAGE: ${{ github.event.head_commit.message }}` to the "Skip if trace-only commit" step and read `"$COMMIT_MESSAGE"` in the script. Step name, order, condition and outputs unchanged. Run the new test.

## Task 5 - assurance-gate.yml (GREEN)
Add `env: HEAD_REF: ${{ github.head_ref }}` to "Derive story slug for trace" and to "Resolve active feature for artefact collection"; read `"$HEAD_REF"` in both scripts. `ref:` checkout input unchanged. Run the new test.

## Task 6 - Regression run (AC5)
Run the seven existing tests that read the workflows, check-trace-commit, check-ci-audit-comment, scripts/check-gate-list.js, scripts/ci-lint.js, scripts/check-pipeline-state-integrity.js.

## Task 7 - Commit
Stage the named files only and commit with the agreed message.

## Added scope (second commit): derived values and wider scan (AC6, AC7, AC8)

## Task 8 - Widened scan and behaviour tests (RED)
Rewrite the reader of tests/check-wfh-s1-workflow-input-hardening.js to read flow-style steps, multi-line quoted and plain run scalars, `with:` entries and github-script `script:` text. Scan expressions by reference path with an explicit allow-list (a stated reason per entry; steps outputs allowed only where provably fixed or numeric, scoped to a file). Add sample workflows per kind of pasted value (must be reported) and per allowed kind (must not be). Add behaviour tests for the override, the "Collect governed artefacts" run line (stub collecting program), the github-script slug lines (stub process.env) and the dash-leading branch value. Run: expect failures on the current workflow.

## Task 9 - assurance-gate.yml derived values (GREEN)
Add env entries FEATURE_SLUG_OVERRIDE (feature resolution step), FEATURE_SLUG (collect step and github-script step); read them as quoted variables and as process.env.FEATURE_SLUG. slug_source, run ids and shas stay as they are.

## Task 10 - End-of-options marker (GREEN)
Put `--` before the branch-name argument to the node -e program.

## Task 11 - Check list line numbers and regression run
Three lines were added above the pinned entries: re-point the 14 entries for assurance-gate.yml from line 158 to 161 in governance/check-list.json. Run check-gate-list, ci-lint, pipeline-state integrity and the nine existing tests.

## Task 12 - Commit
Named files only.
