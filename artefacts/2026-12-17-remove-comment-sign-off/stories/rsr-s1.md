## Story: Remove the unused comment sign-off route

**Story ID:** rsr-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **remove the route that signs a story off from an issue comment, which I do not use**,
So that **sign-off happens only through routes that are actually used and checked**.

## Benefit Linkage

**Metric moved:** Metric: sign-off routes in the repository that nobody uses. It is one on 2026-12-17; the target is none.
**How:** The workflow and its script are deleted.

## Architecture Constraints

- ADR-011 (architecture decision record 11): a behaviour change to workflows and scripts has this story.
- Platform change policy: by pull request.
- The shared module `src/approval-channel/` stays; other parts of the repository use it.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given the repository after the change, When a comment is posted on an issue or pull request, Then no workflow runs that writes a sign-off, because `.github/workflows/approve-dor-github-issue.yml` does not exist.

**AC2:** Given the repository after the change, When it is searched for a command that runs or loads `scripts/process-dor-approval.js`, Then none is found and the file does not exist.

**AC3:** Given the existing approval channel tests, When they run after the change, Then they pass without being changed.

## Out of Scope

- The Jira and Teams adapters and the rest of `src/approval-channel/`.
- Any other way of signing a story off.

## NFRs

None identified.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
