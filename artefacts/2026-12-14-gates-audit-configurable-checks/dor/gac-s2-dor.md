## Definition of Ready: Draw the outer and inner loop diagram from the check list

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s2-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s2-dor-contract.md, reviewed against the ACs and test plan, no mismatch found. This replaces the BLOCKED result of earlier the same day.

**schemaDepends:** [] (the dependency on gac-s1 is a data file, not a pipeline state field)

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | No unresolved HIGH review findings | ✅ | |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | |
| H9 | Architecture constraints | ✅ | |
| H-E2E | Browser-dependent ACs | ✅ | Playwright configured; screenshot comparison and layout assertions |
| H-NFR, H-NFR2, H-NFR3 | NFR profile | ✅ | Confidential |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner; whether that is a non-engineering role is not verified |
| H-ADAPTER, H-INF, H-MIG | Adapter, infrastructure, migration | — | Not applicable |
| H-DESIGN | No colours added outside DESIGN.md | ✅ | Run with `--base origin/master`: `html-shell.js` and `server.js` pass. The new files do not exist yet, so the run before the pull request is the real test |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W1, W2 | NFRs and scope stability | ✅ | Declared unstable |
| W3 | MEDIUM review findings | ✅ | None open |
| W4 | Verification script reviewed | ✅ | Hamish King: "Yes please" to "Do the three scripts describe what you expect, and shall I run definition of ready for epic 1?" |
| W5 | Uncertain test gaps | ⚠️ | Whether an automated accessibility scanner is available was not confirmed |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes, once gac-s1 is merged
Story: Draw the outer and inner loop diagram from the check list - artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope beyond the ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder), skills/subagent-execution or skills/tdd (failing test first; spec and code quality review per task), skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, and the skip is recorded in decisions.md.
- Follow reference/mockup-gates-map/chosen-v1.html and DESIGN.md; render through renderShellWithNav
- Read .github/standards/web-ui/web-ui-patterns.md and .github/architecture-guardrails.md first
- Sanitise all text placed in the page
- Before opening the pull request, run node scripts/check-design-tokens.js <file> --base origin/master on every touched file
- Do not show or deploy the view to anyone until the Metric 3 (a person who did not build it can understand the view) baseline has been taken with three people on today's files
- Open a draft pull request; do not mark it ready for review

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "Yes" to "As engineering lead, do you confirm gac-s2 is ready to build once gac-s1 is merged?"

## Contract amendment 2026-12-17

Added to the estimated touch points: `Dockerfile` (copy `governance/` so the deployed view has the list) and `tests/e2e/capability-matrix.json` (register the new browser spec). Approved by Hamish King on 2026-12-17: "Yes please" to "Shall I add the six files, including that restriction in ils-s1?"
