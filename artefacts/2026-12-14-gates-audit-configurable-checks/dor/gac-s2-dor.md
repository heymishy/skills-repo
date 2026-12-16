## Definition of Ready: Draw the outer and inner loop diagram from the check list

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s2.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s2-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s2-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Outcome: BLOCKED.** No contract is approved and there are no coding instructions.

---

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 | As / Want / So with a named persona | ✅ |  |
| H2 | At least 3 ACs in Given / When / Then | ✅ |  |
| H3 | Every AC has a test | ✅ |  |
| H4 | Out of scope populated | ✅ |  |
| H5 | Benefit linkage names a metric | ✅ |  |
| H6 | Complexity rated | ✅ |  |
| H7 | No unresolved HIGH review findings | ✅ |  |
| H8 | No uncovered ACs | ✅ |  |
| H9 | Architecture constraints populated | ✅ |  |
| H-NFR, H-NFR2, H-NFR3 | NFR profile, no regulated clause, classification set | ✅ | Confidential |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner; whether that is a non-engineering role is not verified |
| H-INF, H-MIG | Infrastructure and migration tracks | — | Not set for this story |
| H-E2E | Browser-dependent ACs | ✅ | Playwright is configured |
| H-ADAPTER | Injectable adapter wiring | — | None introduced |
| H-DESIGN | No colours outside DESIGN.md in touched files | ❌ | scripts/check-design-tokens.js fails on files this story must change. `src/web-ui/utils/html-shell.js` (navigation entry) has #52585F, #3A3F45, #EDEFF2 and #4ADE80, which are not in DESIGN.md. `src/web-ui/server.js` (route) is failed for "#1141", which is an issue number in a comment. |

---

## What has to happen

- Either the check is corrected to judge the colours a story adds and to ignore issue numbers in comments, or the existing colours are fixed or added to DESIGN.md and the issue-number text is reworded.

Warnings were not assessed because a hard block failed.
