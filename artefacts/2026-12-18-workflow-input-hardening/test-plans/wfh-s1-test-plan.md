## Test Plan: Workflow scripts take pull request and push values from environment variables

**Story reference:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18

Tests go in `tests/check-wfh-s1-workflow-input-hardening.js` (plain Node, run by `npm test`), written failing first. The new test has 90 tests. The test reads the workflow files as text and extracts each step's script with a small line-based reader (no new dependency). Each run of an extracted script uses its own temporary folder.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | Unit: read the steps of `trace-commit.yml` and `assurance-gate.yml` that use the commit message, the branch name and earlier steps' values | Each value is set under `env:` and the script reads the environment variable; none is written into script text |
| AC2 | Integration: extract the changed scripts and run each with ordinary values in a temporary folder with a stub `GITHUB_OUTPUT` file | Same outputs as before: `skip=true` and `skip=false`, same slug, same feature slug |
| AC3 | Integration: run the same extracted scripts with values containing quotes, dollar signs, backticks, newlines and spaces | Exit code 0; the output file holds only the expected keys; no extra file is created in the temporary folder; the commit message check gives the same `skip` result as for the same text without the special characters |
| AC4 | Unit: scan every file under `.github/workflows/` and fail on any listed free-text event value in script text. A self-check feeds the scanner a sample workflow that still substitutes a value and asserts it is reported | Passes on the repository after the change; the self-check shows the scan reports a substituted value |
| AC5 | Run the existing tests that read these workflows (list below) | All pass |
| AC6 (unit) | Read the steps in `assurance-gate.yml` that use values produced by earlier steps | Values are set under `env:`; shell scripts read them as quoted variables; the github-script text reads `process.env`; none is written into script text |
| AC6 (integration) | Extract those scripts and run them in a temporary folder with a stub `GITHUB_OUTPUT` file and a stub for the collecting program, first with ordinary values, then with values containing quotes, dollar signs, backticks, newlines and spaces; run the github-script body with a stub `process.env` | Ordinary values: same outputs as before. Awkward values: exit code 0, only the expected keys written, the value passed as one argument, no extra file in the folder |
| AC7 (unit) | Read the `node -e` call in `assurance-gate.yml` that is passed the branch name | An end-of-options marker (`--`) sits directly before the branch-name argument |
| AC7 (integration) | Run the extracted `node -e` program with an ordinary branch name and with a branch name starting with a dash (a harmless string such as `-x y`) | Ordinary: same slug as before. Dash-leading: exit code 0, the value is read as the branch name |
| AC8 | Unit: feed the scanner sample workflows, one per kind of value substituted into script text (event values, step and needs outputs, github-script text, bracket-style and `toJSON` expressions, flow-style steps, multi-line quoted and plain `run:` values). Also feed samples that must not be reported (checkout inputs, `env:` values, and the allow-listed entries). Then scan the repository's workflows | Every substituted-value sample is reported with file and step; every allow-listed sample is not; the repository scan passes. The test has an explicit allow-list with a stated reason per entry |

Existing tests that read `trace-commit.yml` or `assurance-gate.yml` (found by searching `tests/` for the file names), which must still pass: `tests/check-assurance-gate.js`, `tests/check-bkn-s1-bookkeeping-push-noise.js`, `tests/check-caa2-adapter.js`, `tests/check-caa3-config.js`, `tests/check-gpa-sc04-test-output-format.js`, `tests/check-gpa-sc07-inline-js-extraction.js`, `tests/check-trw1-trace-writer.js`. `tests/check-trace-commit.js` and `tests/check-ci-audit-comment.js` name the files in text but do not read them; they are run as well.

## Coverage gaps

None.

## Test Data Strategy

**Source:** Synthetic strings built in the test, using only harmless special-character text: quotes, dollar signs, backticks, newlines and spaces, plus one value starting with a dash. **PCI/sensitivity in scope:** No.

## NFR Tests

- Performance: the change adds environment variables only; no timing test. The new test runs in under 5 seconds.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The tests run the scripts with `bash` on the test machine, not on the hosted workflow runner | The runner is not available to the test | Scripts use plain shell features; the first real run after merge is checked in the verification script |
| The line-based reader may not cover every way of writing a script block | No YAML library in the repository | The reader handles the block styles used in this repository plus the styles in the AC8 samples; the self-checks in AC4 and AC8 cover the scan itself |
| The github-script body runs in the test with a stub rather than the real action | The action is not available to the test | The test checks that the body reads `process.env` and gives the same values for ordinary input |
