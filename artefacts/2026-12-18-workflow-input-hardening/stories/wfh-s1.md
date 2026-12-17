## Story: Workflow scripts take pull request and push values from environment variables

**Story ID:** wfh-s1
**Track:** short
**Feature:** workflow input hardening

## Context

Short track, so there is no discovery or benefit metric of its own. This is a small hardening change: pass values taken from pull request and push events, and values produced by earlier steps, to workflow scripts through environment variables instead of substituting them into script text, and add a test that keeps it that way.

Two workflow files are in scope: `.github/workflows/trace-commit.yml` and `.github/workflows/assurance-gate.yml`. The commit message, the pull request head branch name and the values produced by earlier steps are the kinds of value concerned. Checkout inputs and numeric ids are not script text and stay as they are.

The other workflows under `.github/workflows/` were checked for the same pattern and need no change.

The scope was widened on 2026-12-18 with the owner's agreement, from the event values alone to the values produced by earlier steps, one end-of-options marker on an argument, and a wider scan in the test.

## User Story

As a **platform maintainer**,
I want to **have the two workflows pass event values, and values produced by earlier steps, to their scripts through environment variables**,
So that **workflow scripts do not depend on what those values contain**.

## Benefit Linkage

**Metric moved:** Metric: places in the two workflow files where an event value or an earlier step's output is substituted into script text. It is six on 2026-12-18; the target is none, held by a test.
**How:** The values are read from environment variables in the scripts, and a test fails if one is substituted back.

## Architecture Constraints

- Architecture guardrails (`.github/architecture-guardrails.md`) and the platform change policy: changes to `.github/workflows/` go by pull request, with no ADR (architecture decision record) affected.
- Artefact-first rule: this story is the chain for the change to the workflow files and the new test.
- Behaviour for ordinary values must not change: same outputs, same step names, same step order, same conditions.
- Wording: the repository is public, so artefacts and the pull request refer to this only as "workflow input hardening" and describe it only as passing values through environment variables.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given `trace-commit.yml` and `assurance-gate.yml`, When the script text of each step is read, Then the commit message, the pull request head branch name and the values produced by earlier steps reach the scripts through environment variables, and none of them is written into script text.

**AC2:** Given ordinary values, When each changed script runs, Then it produces the same outputs as before: the commit message check writes `skip=true` for a message containing `[post-merge]` and `skip=false` otherwise, and the steps that derive and use the feature slug give the same slug as before.

**AC3:** Given values containing quotes, dollar signs, backticks, newlines and spaces, When each changed script is extracted from the workflow file and run in a temporary folder with those values set as environment variables, Then it does not fail, does nothing beyond its normal work, and treats the value as plain text (for the commit message check, the same `skip` result as for the same text without the special characters).

**AC4:** Given the workflow files under `.github/workflows/`, When the new test runs, Then it fails if any script text contains a free-text value taken from the event from the list in the test, and it passes on the repository once this change is made.

**AC5:** Given the existing tests that read `trace-commit.yml` and `assurance-gate.yml`, When `npm test` runs, Then each of them still passes.

**AC6:** Given `assurance-gate.yml`, When the script text of its steps is read, Then the values produced by earlier steps reach the scripts through `env:` entries, are read as quoted variables (in a github-script step through `process.env`), and are not written into script text; for ordinary values each step gives the same outputs as before; with values containing quotes, dollar signs, backticks, newlines and spaces the extracted scripts do not fail and do nothing beyond their normal work.

**AC7:** Given the `node -e` program in `assurance-gate.yml` that is passed the branch name, When the branch name is passed to it, Then an end-of-options marker (`--`) comes before the value; for an ordinary branch name the program gives the same slug as before, and a value that starts with a dash is read as the branch name.

**AC8:** Given the widened scan in the new test, When it is run on sample workflows that substitute each kind of value into script text (event values, step and needs outputs, github-script text, bracket-style and `toJSON` expressions, flow-style steps, and multi-line quoted or plain `run:` values), Then it reports every one; and Then it passes on the repository. Values that are not script text are skipped only through an explicit allow-list with a stated reason per entry.

## Out of Scope

- Any other change to the workflows, including checkout inputs and values that only ever hold fixed words.
- Permissions changes.
- Branch protection and repository settings.

## NFRs

- **Performance:** The workflows are no slower. The change adds environment variables only.

## Complexity Rating

**Rating:** 2 (was 1 before the scope was widened; the edits are still small, but the widened scan has to recognise several ways of writing a script block, which is the one place with some ambiguity)
**Scope stability:** Stable
