# AC Verification Script: Remove the unused comment sign-off route

**Story reference:** artefacts/2026-12-17-remove-comment-sign-off/stories/rsr-s1.md
**Script version:** 1

## Scenarios

1. **The workflow is gone.** In the repository's Actions tab after merge, "DoR Approval" is no longer listed as a runnable workflow.
2. **The script is gone.** `scripts/process-dor-approval.js` is not in the repository.
3. **Nothing else broke.** `node tests/check-dor-approval.js` and `node tests/check-approval-adapters.js` pass.
