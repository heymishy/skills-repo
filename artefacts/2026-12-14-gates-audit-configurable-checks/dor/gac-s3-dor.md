## Definition of Ready: Select a gate to see what it tests and where its rule lives

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s3-review-3.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s3-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. This replaces the BLOCKED result of earlier the same day: AC7's organisation file clause moved to gac-s10, and the design colour check now judges only added colours.
**schemaDepends:** []

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | No unresolved HIGH review findings | ✅ | |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | gac-s2 is merged |
| H9 | Architecture constraints | ✅ | |
| H-E2E | Browser-dependent ACs | ✅ | Playwright configured |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner |
| H-ADAPTER, H-INF, H-MIG | Adapter, infrastructure, migration | — | Not applicable |
| H-DESIGN | No colours added outside DESIGN.md | ✅ | Run with `--base origin/master`: `server.js` and `journey.js` pass; the new files do not exist yet, so the run before the pull request is the real test |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared stable |
| W3 | MEDIUM review findings | ✅ | None open |
| W4 | Verification script reviewed | ✅ | Hamish King: "Yes please" to "Do the three scripts describe what you expect, and shall I run definition of ready for epic 1?" |
| W5 | Uncertain test gaps | ⚠️ | Where a gate result is shown in the web interface beyond the readiness failure was not traced; rule files may not be in the deployed image |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Select a gate to see what it tests and where its rule lives - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder), skills/tdd or skills/subagent-execution, skills/implementation-review (save its record under review/ as <story-id>-implementation-review.md), skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, recorded in decisions.md.
- Build on the merged gac-s2 page and governance/check-list.json; show only what the list says, and label old evaluation results as old
- The rule file reader returns only files the check list cites; test path traversal and arbitrary paths; escape all text
- Render through renderShellWithNav; follow DESIGN.md and web-ui-patterns.md; before the pull request run node scripts/check-design-tokens.js <file> --base origin/master on every touched source file
- Open a draft pull request; do not mark it ready for review

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "Yes" to "As engineering lead, do you sign off gac-s3 to be built?"
