# AC Verification Script: Workflow scripts take pull request and push values from environment variables

**Story reference:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Script version:** 2

## Setup

A copy of the repository with the change, and Node. Commands run from the repository root.

## Scenarios

1. **Values arrive through the environment.** Open `.github/workflows/trace-commit.yml` and `.github/workflows/assurance-gate.yml`. Where a script uses the commit message, the pull request head branch name or a value produced by an earlier step, the value is set under `env:` and the script reads the variable. The checkout inputs are unchanged.
2. **Ordinary values behave as before.** Run `node tests/check-wfh-s1-workflow-input-hardening.js`. The cases for ordinary values pass: `skip=true` for a message containing `[post-merge]`, `skip=false` otherwise, and the same slugs as before.
3. **Awkward text is plain text.** In the same run, the cases with quotes, dollar signs, backticks, newlines and spaces pass.
4. **The test passes on the repository.** Run the test and confirm it passes; the test's own sample cases cover the failing side.
5. **Existing tests still pass.** Run `node tests/check-assurance-gate.js`, `node tests/check-bkn-s1-bookkeeping-push-noise.js`, `node tests/check-caa2-adapter.js`, `node tests/check-caa3-config.js`, `node tests/check-gpa-sc04-test-output-format.js`, `node tests/check-gpa-sc07-inline-js-extraction.js` and `node tests/check-trw1-trace-writer.js`. Each reports no failures.
6. **The full suite passes.** Run `npm test`. No new failures against master.
7. **Values produced by earlier steps arrive through the environment.** In `.github/workflows/assurance-gate.yml`, the steps that use values produced by earlier steps set them under `env:` and read them as quoted variables (`process.env` in the github-script step).
8. **Dash-leading branch names.** In `assurance-gate.yml`, the branch-name argument to the `node -e` program has `--` directly before it. The test cases for an ordinary name and for a name starting with a dash both pass.
9. **The widened scan holds.** Run the test and confirm it passes; the test's own sample cases cover the failing side.
10. **First real runs.** After the pull request is merged, the Trace Commit run on master and the Assurance Gate run on the next pull request both finish green, and a push whose message contains `[post-merge]` is still skipped.
