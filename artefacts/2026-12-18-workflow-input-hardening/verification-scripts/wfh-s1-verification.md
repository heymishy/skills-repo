# AC Verification Script: Workflow scripts take pull request and push values from environment variables

**Story reference:** artefacts/2026-12-18-workflow-input-hardening/stories/wfh-s1.md
**Script version:** 1

## Setup

A copy of the repository with the change, and Node. Commands run from the repository root.

## Scenarios

1. **Values arrive through the environment.** Open `.github/workflows/trace-commit.yml`, step "Skip if trace-only commit". The commit message is set under `env:` and the script reads the variable. Open `.github/workflows/assurance-gate.yml`, steps "Derive story slug for trace" and "Resolve active feature for artefact collection". The head branch name is set under `env:` and the scripts read the variable. The `ref:` checkout input near the top is unchanged.
2. **Ordinary values behave as before.** Run `node tests/check-wfh-s1-workflow-input-hardening.js`. The cases for ordinary values pass: `skip=true` for a message containing `[post-merge]`, `skip=false` otherwise, and the same slugs as before.
3. **Awkward text is plain text.** In the same run, the cases with quotes, dollar signs, backticks, newlines and spaces pass.
4. **The test holds the line.** In a throwaway copy of the repository, put `${{ github.head_ref }}` back into a `run:` script in one workflow and run the test. It fails and names the file and step. Undo the change.
5. **Existing tests still pass.** Run `node tests/check-assurance-gate.js`, `node tests/check-bkn-s1-bookkeeping-push-noise.js`, `node tests/check-caa2-adapter.js`, `node tests/check-caa3-config.js`, `node tests/check-gpa-sc04-test-output-format.js`, `node tests/check-gpa-sc07-inline-js-extraction.js` and `node tests/check-trw1-trace-writer.js`. Each reports no failures.
6. **The full suite passes.** Run `npm test`. No new failures against master.
7. **Earlier steps' values arrive through the environment.** In `.github/workflows/assurance-gate.yml`, the step "Resolve active feature for artefact collection" sets the feature slug override under `env:` and reads it as a quoted variable; the step "Collect governed artefacts" and the github-script step set the resolved slug under `env:` and read it from there (`process.env` in the github-script step). The `slug_source` line is unchanged.
8. **Dash-leading branch names.** In the feature resolution step, the branch-name argument to the `node -e` program has `--` directly before it. The test cases for an ordinary name and for a name starting with a dash both pass.
9. **The widened scan holds.** In a throwaway copy of the repository, paste one of each into a script in a workflow and run the test each time: a step output, a bracket-style `github['head_ref']`, and a value inside github-script text. Each makes the test fail and name the file and step. Undo the changes.
10. **First real runs.** After the pull request is merged, the Trace Commit run on master and the Assurance Gate run on the next pull request both finish green, and a push whose message contains `[post-merge]` is still skipped.
