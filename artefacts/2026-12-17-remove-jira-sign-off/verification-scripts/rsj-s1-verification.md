# AC Verification Script: Remove the unused Jira sign-off route

**Story reference:** artefacts/2026-12-17-remove-jira-sign-off/stories/rsj-s1.md
**Script version:** 1

## Scenarios

1. **The adapter is gone.** `src/approval-channel/adapters/jira-adapter.js` is not in the repository.
2. **A Jira channel is refused.** Select the channel `jira-transition` in a copy of the context file and run the approval channel selection. It says the channel is not supported.
3. **Nothing else broke.** `node tests/check-approval-adapters.js` and `node tests/check-dor-approval.js` pass.
