## Test Plan: Remove the unused comment sign-off route

**Story reference:** artefacts/2026-12-17-remove-comment-sign-off/stories/rsr-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-17

Tests go in `tests/check-rsr-s1-comment-sign-off-removed.js` (plain Node, run by `npm test`), written failing first.

## AC Coverage

| AC | Test | Expected |
|----|------|----------|
| AC1 | The workflow file is absent, and no workflow mentions the command | Passes only after removal |
| AC2 | The script is absent, and no file under scripts, src or .github/workflows runs or loads it | Passes only after removal |
| AC3 | Run tests/check-dor-approval.js and tests/check-approval-adapters.js | Both pass unchanged |

## Coverage gaps

None.

## Test Data Strategy

**Source:** The repository's own files. **PCI/sensitivity in scope:** No.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Comments saying the command is how to approve may remain in the adapters | Those adapters are out of scope | Noted in the pull request |
