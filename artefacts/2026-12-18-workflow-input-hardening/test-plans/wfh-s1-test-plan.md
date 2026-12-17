## Test Plan: Workflow scripts take pull request and push values from environment variables

**Story reference:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18

Tests go in `tests/check-wfh-s1-workflow-input-hardening.js` (plain Node, run by `npm test`), written failing first. The test reads the workflow files as text and extracts each step's `run:` block with a small line-based reader (no new dependency). Each run of an extracted script uses its own temporary folder.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | Unit: read the "Skip if trace-only commit" step in `trace-commit.yml` and the story slug and feature resolution steps in `assurance-gate.yml` | Each step sets the value in `env:` and its script reads the environment variable; the script text holds no `github.head_ref` or `github.event.head_commit.message` |
| AC2 | Integration: extract the three scripts, run each with ordinary values (a message with and without `[post-merge]`; a branch name containing a story slug) in a temporary folder with a stub `GITHUB_OUTPUT` file | `skip=true` and `skip=false` as before; same slug as before; same feature slug as before |
| AC3 | Integration: run the same extracted scripts with values containing quotes, dollar signs, backticks, newlines and spaces | Exit code 0; the output file holds only the expected keys; no extra file is created in the temporary folder; the commit message check gives the same `skip` result as for the same text without the special characters |
| AC4 | Unit: scan every file under `.github/workflows/`; list each `run:` block; fail on any listed free-text event value. A self-check feeds the scanner a sample workflow that still pastes a value and asserts it is reported | Passes on the repository after the change; the self-check proves the scan fails when a value is pasted |
| AC5 | Run the existing tests that read these workflows (list below) | All pass |

Existing tests that read `trace-commit.yml` or `assurance-gate.yml` (found by searching `tests/` for the file names), which must still pass: `tests/check-assurance-gate.js`, `tests/check-bkn-s1-bookkeeping-push-noise.js`, `tests/check-caa2-adapter.js`, `tests/check-caa3-config.js`, `tests/check-gpa-sc04-test-output-format.js`, `tests/check-gpa-sc07-inline-js-extraction.js`, `tests/check-trw1-trace-writer.js`. `tests/check-trace-commit.js` and `tests/check-ci-audit-comment.js` name the files in text but do not read them; they are run as well.

## Coverage gaps

None.

## Test Data Strategy

**Source:** Synthetic strings built in the test. **PCI/sensitivity in scope:** No.

## NFR Tests

- Performance: the change adds environment variables only; no timing test. The new test runs in under 5 seconds.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The tests run the scripts with `bash` on the test machine, not on the hosted workflow runner | The runner is not available to the test | Scripts use plain shell features; the first real run after merge is checked in the verification script |
| The line-based reader may not cover every way of writing a `run:` block | No YAML library in the repository | The reader handles the block styles used in this repository; the self-check in AC4 covers the scan itself |
