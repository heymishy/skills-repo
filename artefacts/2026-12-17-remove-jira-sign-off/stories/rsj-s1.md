## Story: Remove the unused Jira sign-off route

**Story ID:** rsj-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **remove the route that signs a story off from a Jira comment or transition, which I do not use**,
So that **sign-off happens only through routes that are used and checked**.

## Benefit Linkage

**Metric moved:** Metric: sign-off routes in the repository that nobody uses. It is one on 2026-12-17 (the Jira route; the GitHub comment route was removed the same day); the target is none.
**How:** The Jira adapter and its tests are deleted.

## Architecture Constraints

- ADR-011 (architecture decision record 11): a behaviour change to approval code has this story.
- Platform change policy: by pull request.
- The Teams adapter and the rest of `src/approval-channel/` stay; other parts of the repository use them.

## Dependencies

- **Upstream:** None
- **Downstream:** None

## Acceptance Criteria

**AC1:** Given the repository after the change, When a Jira comment or transition event reaches the approval channel code, Then nothing writes a sign-off, because `src/approval-channel/adapters/jira-adapter.js` does not exist and nothing loads it.

**AC2:** Given a context file that selects the `jira-transition` channel, When the approval channel is selected, Then it refuses with a clear message and does not fall back to another channel without saying so.

**AC3:** Given the tests for the Teams adapter, the notification channel and the sign-off record, When they run after the change, Then they pass, with only the Jira cases removed.

## Out of Scope

- The Teams adapter and the notification channels.
- Documents that still mention the Jira route (listed in the pull request).
- Any other way of signing a story off.

## NFRs

None identified.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable
