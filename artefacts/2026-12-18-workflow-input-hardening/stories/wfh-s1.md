## Story: Workflow scripts take pull request and push values from environment variables

**Story ID:** wfh-s1
**Track:** short
**Feature:** workflow input hardening

## Context

Short track, so there is no discovery or benefit metric of its own. This is a small hardening change to two workflow files. Two workflows paste values taken from pull request and push events into the text of shell scripts. Values from events should not be pasted into script text; they should reach the script as environment variables.

The two places, checked by reading the files on 2026-12-18:

- `.github/workflows/trace-commit.yml`, step "Skip if trace-only commit" (about line 47): the push commit message (`github.event.head_commit.message`) is placed in the script text.
- `.github/workflows/assurance-gate.yml`: the pull request head branch name (`github.head_ref`) is placed in script text in the step "Derive story slug for trace" (about line 51) and in the step "Resolve active feature for artefact collection" (about line 127).

Not script text, so they stay: the `ref: ${{ github.head_ref }}` checkout input in `assurance-gate.yml` (about line 20), and numeric ids such as the pull request number and workflow run id.

### Other workflows checked

Every file under `.github/workflows/` was searched for `github.event.*`, `github.head_ref` and `inputs.*` inside `run:` script text or `github-script` text.

| Workflow | Where | Verdict | Reason |
|----------|-------|---------|--------|
| `trace-commit.yml` | push commit message in a `run:` script | In scope | Free text from the event |
| `assurance-gate.yml` | head branch name in two `run:` scripts | In scope | Free text from the event |
| `assurance-gate.yml` | `ref:` checkout input (about line 20) | Out of scope | A step input, not script text |
| `assurance-gate.yml` | `github.event.pull_request.body` (about line 108) | Out of scope | Already passed through an environment variable (`PR_BODY`) |
| `assurance-gate.yml` | `steps.*.outputs.*` placed in script text (about lines 110, 152, 215, 216) | Out of scope | Values derived by earlier steps, not read straight from the event; listed for the owner to decide on separately |
| `bri-s3.4-cross-tenant-repeat-gate.yml`, `core-browser-tests.yml`, `e2e.yml` | `ref: ${{ github.head_ref }}` checkout input | Out of scope | A step input, not script text |
| `ci-chain-status-notify.yml` | workflow run name, conclusion and head sha | Out of scope | Already passed through environment variables |
| `deploy-group-auto-rerun.yml` | `github.event.workflow_run.id` in `run:` scripts | Out of scope | A numeric id |
| `ppc-capture-worker.yml` | `inputs.*` | Out of scope | Already passed through environment variables, or used as an artefact name |
| `trace-validation.yml` | pull request label names | Out of scope | Already passed through an environment variable (`LABELS`) |

No other workflow places an event value in script text.

## User Story

As a **platform maintainer**,
I want to **have the two workflows pass event values to their scripts through environment variables**,
So that **workflow scripts do not depend on what those values contain**.

## Benefit Linkage

**Metric moved:** Metric: places where a commit message or head branch name is pasted into workflow script text. It is three in two files on 2026-12-18; the target is none, held by a test.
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

**AC4:** Given the workflow files under `.github/workflows/`, When the new test runs, Then it fails if any `run:` script text contains `github.head_ref`, `github.event.head_commit.message`, or another free-text event value from the list in the test (pull request title and body, head commit author name, branch name from `github.event.pull_request.head.ref`, and comment bodies), and it passes on the repository once this change is made.

**AC5:** Given the existing tests that read `trace-commit.yml` and `assurance-gate.yml`, When `npm test` runs, Then each of them still passes.

## Out of Scope

- Any other change to the workflows, including the `ref:` checkout input and values derived by earlier steps.
- Permissions changes.
- Branch protection and repository settings.

## NFRs

- **Performance:** The workflows are no slower. The change adds environment variables only.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
