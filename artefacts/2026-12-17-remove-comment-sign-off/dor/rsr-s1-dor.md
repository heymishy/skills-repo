## Definition of Ready: Remove the unused comment sign-off route

**Story reference:** artefacts/2026-12-17-remove-comment-sign-off/stories/rsr-s1.md
**Test plan reference:** artefacts/2026-12-17-remove-comment-sign-off/test-plans/rsr-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

## Contract

**What will be built:** the workflow and script are deleted and one test is added.
**What will NOT be built:** no change to `src/approval-channel/` or any other test.
**How each AC will be verified:** as the test plan's table.
**schemaDepends:** []
**Estimated touch points:** Files: .github/workflows/approve-dor-github-issue.yml, scripts/process-dor-approval.js, tests/check-rsr-s1-comment-sign-off-removed.js. Services: none. APIs: none.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | Short track: no review |
| H8, H8-ext, H9 | Coverage, dependencies, architecture constraints | ✅ | No upstream story |
| H-NFR | NFRs | ✅ | In the story |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN, H-GOV | Browser, adapter, infrastructure, migration, design, approver | — | Not applicable |

## Warnings

| # | Check | Status | Notes |
|---|-------|--------|-------|
| W4 | Verification script reviewed | ⚠️ | Not confirmed as read by the owner |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Remove the unused comment sign-off route - artefacts/2026-12-17-remove-comment-sign-off/stories/rsr-s1.md
Test plan: artefacts/2026-12-17-remove-comment-sign-off/test-plans/rsr-s1-test-plan.md

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder), skills/tdd, skills/implementation-review, skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Change only the files in the contract
- Open a draft pull request; do not mark it ready for review

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "Yes" to "As engineering lead, do you sign off ils-s1 and rsr-s1 to be built?"

## Contract amendment 2026-12-17

Added to the estimated touch points: `skills/persona-routing/SKILL.md` and `src/approval-channel/index.js`, only to stop them telling approvers to use the deleted command. Approved by Hamish King on 2026-12-17: "Yes please" to "Shall I add the six files, including that restriction in ils-s1?"
