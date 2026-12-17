## Test Plan: Remove the unused Jira sign-off route

**Story reference:** artefacts/2026-12-17-remove-jira-sign-off/stories/rsj-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-17

Tests go in `tests/check-rsj-s1-jira-sign-off-removed.js` (plain Node, run by `npm test`), written failing first.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | The adapter file is absent, and nothing under src, scripts and .github/workflows loads it or handles a Jira approval payload | Passes only after removal |
| AC2 | Select the channel with a `jira-transition` hint | A clear refusal naming the unsupported channel, not a silent no-op or a different adapter |
| AC3 | Run the approval adapter, sign-off record and notification tests | They pass with only the Jira cases removed; the number of Teams cases is unchanged |

## Coverage gaps

None.

## Test Data Strategy

**Source:** The repository's own files and synthetic payloads. **PCI/sensitivity in scope:** No.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| A deployed context file may select the Jira channel | Deployed configuration was not inspected | The implementation plan searches every context file in the repository, and the pull request says to check deployed ones |
