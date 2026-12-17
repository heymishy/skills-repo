## Story: Workflow scripts take pull request and push values from environment variables

**Story ID:** wfh-s1
**Track:** short
**Feature:** workflow input hardening

## Context

Short track, so there is no discovery or benefit metric of its own. This is a small hardening change to two workflow files. Two workflows paste values taken from pull request and push events into the text of shell scripts. Values from events should not be pasted into script text; they should reach the script as environment variables.

The two places, checked by reading the files on 2026-12-18:

- `.github/workflows/trace-commit.yml`, step "Skip if trace-only commit" (about line 47): the push commit message (`github.event.head_commit.message`) is placed in the script text.
- `.github/workflows/assurance-gate.yml`: the pull request head branch name (`github.head_ref`) is placed in script text in the step "Derive story slug for trace" (about line 51) and in the step "Resolve active feature for artefact collection" (about line 127).

Scope widened on 2026-12-18 with the owner's agreement, to three more values in `assurance-gate.yml` that come from earlier steps' outputs, one argument marker, and a wider scan in the test:

- The feature slug override read from the repository context file, in the step "Resolve active feature for artefact collection" (about line 113): `OVERRIDE='${{ steps.ci_attach_cfg.outputs.feature_slug_override }}'`.
- The resolved feature slug in the run line of the step "Collect governed artefacts" (about line 155).
- The same resolved feature slug inside the github-script text (about line 218).
- The branch-name value passed as an argument to the `node -e` program in the step "Resolve active feature for artefact collection" gets an end-of-options marker (`--`) before it, so a value that starts with a dash is read as a value.

Not script text, so they stay: the `ref: ${{ github.head_ref }}` checkout input in `assurance-gate.yml` (about line 20), numeric ids such as the pull request number and workflow run id, hex shas, and the `slug_source` output (about line 219), which only ever holds one of four fixed words (`override`, `pr-body`, `branch-name`, `auto-resolved`).

### Other workflows checked

Every file under `.github/workflows/` was searched for `github.event.*`, `github.head_ref` and `inputs.*` inside `run:` script text or `github-script` text.

| Workflow | Where | Verdict | Reason |
|----------|-------|---------|--------|
| `trace-commit.yml` | push commit message in a `run:` script | In scope | Free text from the event |
| `assurance-gate.yml` | head branch name in two `run:` scripts | In scope | Free text from the event |
| `assurance-gate.yml` | `ref:` checkout input (about line 20) | Out of scope | A step input, not script text |
| `assurance-gate.yml` | `github.event.pull_request.body` (about line 110) | Out of scope | Already passed through an environment variable (`PR_BODY`) |
| `assurance-gate.yml` | `steps.ci_attach_cfg.outputs.feature_slug_override` in a `run:` script (about line 113) | In scope (widened) | Value read from the repository context file by an earlier step; free text |
| `assurance-gate.yml` | `steps.resolve_feature.outputs.slug` in a `run:` line (about line 155) and in github-script text (about line 218) | In scope (widened) | Value derived by an earlier step from the PR body, branch name or context file; free text |
| `assurance-gate.yml` | `steps.resolve_feature.outputs.slug_source` in github-script text (about line 219) | Out of scope | Only ever one of four fixed words |
| `bri-s3.4-cross-tenant-repeat-gate.yml`, `core-browser-tests.yml`, `e2e.yml` | `ref: ${{ github.head_ref }}` checkout input | Out of scope | A step input, not script text |
| `ci-chain-status-notify.yml` | workflow run name, conclusion and head sha | Out of scope | Already passed through environment variables |
| `deploy-group-auto-rerun.yml` | `github.event.workflow_run.id` in `run:` scripts | Out of scope | A numeric id |
| `ppc-capture-worker.yml` | `inputs.*` | Out of scope | Already passed through environment variables, or used as an artefact name |
| `trace-validation.yml` | pull request label names | Out of scope | Already passed through an environment variable (`LABELS`) |

No other workflow places an event value in script text.

## User Story

As a **platform maintainer**,
I want to **have the two workflows pass event values, and values produced by earlier steps, to their scripts through environment variables**,
So that **workflow scripts do not depend on what those values contain**.

## Benefit Linkage

**Metric moved:** Metric: places where a commit message, head branch name or earlier step's output is pasted into workflow script text. It is six in two files on 2026-12-18 (three first counted, three added when the scope was widened); the target is none, held by a test.
**How:** The values are read from environment variables in the scripts, and a test fails if one is pasted back.

## Architecture Constraints

- Architecture guardrails (`.github/architecture-guardrails.md`) and the platform change policy: changes to `.github/workflows/` go by pull request, with no ADR (architecture decision record) affected.
- Artefact-first rule: this story is the chain for the change to the workflow files and the new test.
- Behaviour for ordinary values must not change: same outputs, same step names, same step order, same conditions.
- Wording: the repository is public, so artefacts and the pull request refer to this only as "workflow input hardening" and describe it only as passing event values through environment variables.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given `trace-commit.yml` and `assurance-gate.yml`, When the script text of each step is read, Then the push commit message and the pull request head branch name reach the scripts through environment variables, and neither is written into script text.

**AC2:** Given an ordinary commit message and an ordinary branch name, When each changed script runs, Then it produces the same outputs as before: the commit message check writes `skip=true` for a message containing `[post-merge]` and `skip=false` otherwise, the story slug step writes the same slug, and the feature resolution step resolves the same feature slug.

**AC3:** Given values containing quotes, dollar signs, backticks, newlines and spaces, When each changed script is extracted from the workflow file and run in a temporary folder with those values set as environment variables, Then it does not fail and does nothing beyond its normal work, and treats the value as plain text (for the commit message check, the same `skip` result as for the same text without the special characters).

**AC4:** Given the workflow files under `.github/workflows/`, When the new test runs, Then it fails if any `run:` script text contains `github.head_ref`, `github.event.head_commit.message`, or another free-text event value from the list in the test (pull request title and body, head commit author name, branch name from `github.event.pull_request.head.ref`, comment bodies, `github.actor`, `github.ref`, and `github.event.release.*`), and it passes on the repository once this change is made.

**AC5:** Given the existing tests that read `trace-commit.yml` and `assurance-gate.yml`, When `npm test` runs, Then each of them still passes.

**AC6:** Given `assurance-gate.yml`, When the script text of the steps "Resolve active feature for artefact collection", "Collect governed artefacts" and the github-script step is read, Then the feature slug override and the resolved feature slug reach those scripts through `env:` entries and are read as quoted shell variables (in the github-script step through `process.env`), none of the three is written into script text, and for ordinary values each step gives the same outputs as before. Run with values containing quotes, dollar signs, backticks, newlines and spaces, the extracted scripts do not fail and do nothing beyond their normal work.

**AC7:** Given the `node -e` program in the step "Resolve active feature for artefact collection", When the branch name is passed to it, Then an end-of-options marker (`--`) comes before the value, and for an ordinary branch name the program gives the same slug as before; for a value that starts with a dash it reads the value as the branch name.

**AC8:** Given the widened scan in the new test, When it is run on a sample workflow that pastes each of these kinds of value into script text, Then it reports every one: `actions/github-script` `script:` text, step outputs (`steps.*.outputs.*`) and `needs.*`, bracket-style expressions (`github['head_ref']`, `github.event.pull_request['title']`), `toJSON(github.event)`, steps written in flow style, and `run:` values written as multi-line quoted or plain scalars; and Then it passes on the repository. Expressions that are not script text are skipped only through an explicit allow-list in the test, each entry with its stated reason: `ref:` inputs under `with:`, `env:` values, and numeric ids and hex shas (`github.run_id`, `github.sha`, `github.repository`, `github.run_number`, and `steps.*.outputs.run_id` only where it is provably numeric).

## Out of Scope

- Any other change to the workflows, including the `ref:` checkout input and the `slug_source` output.
- Permissions changes.
- Branch protection and repository settings.

## NFRs

- **Performance:** The workflows are no slower. The change adds environment variables only.

## Complexity Rating

**Rating:** 2 (was 1 before the scope was widened; the edits are still small, but the widened scan has to recognise several ways of writing a script block, which is the one place with some ambiguity)
**Scope stability:** Stable
