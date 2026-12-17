# Definition of Done: Remove the unused Jira sign-off route (rsj-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1200 | **Merged:** 2026-12-17 (merge commit 682231b7d)
**Story:** artefacts/2026-12-17-remove-jira-sign-off/stories/rsj-s1.md
**Test plan:** artefacts/2026-12-17-remove-jira-sign-off/test-plans/rsj-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-17-remove-jira-sign-off/dor/rsj-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-17

**Outcome:** COMPLETE

---

## AC Coverage

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: nothing writes a sign-off from a Jira event. Evidence: `src/approval-channel/adapters/jira-adapter.js` is absent on merged master; `tests/check-rsj-s1-jira-sign-off-removed.js` passes (8 of 8) | `integration-real-code` | None |
| AC2 | ✅ | Criterion: selecting the `jira-transition` channel is refused with a clear message. Evidence: the same test checks both context forms and the sign-off record function, with no fallback to another channel | `integration-real-code` | None |
| AC3 | ✅ | Criterion: the Teams, notification and sign-off record tests pass with only the Jira cases removed. Evidence: `check-approval-adapters.js` (10, all Teams) and `check-dor-approval.js` (43) pass on merged master | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None. The sign-off record function was also made to refuse the channel, which review asked for and the contract's files allowed.

## Process Deviations

The builder was briefed with the inner loop skills from the start; the independent review ran before the pull request and passed with one minor finding, fixed.

## Test Plan Coverage

8 of 8 story tests pass on merged master. Full suite on the branch: 939 files, 2 load-related failures that pass alone. All nine checks passed on the pull request.

## NFR Status

None identified in the story.

## Follow-ups

- A deployed fork's own context file that selects the Jira channel would now be refused; none was visible.
- `docs/HANDOFF.md`, `CHANGELOG.md`, `skills/persona-routing/SKILL.md` and `.github/architecture-guardrails.md` still mention the route.
- The owner has not confirmed reading the verification script.

## Metrics

Sign-off routes nobody uses: the GitHub comment route and the Jira route are both removed. Others were not assessed.
