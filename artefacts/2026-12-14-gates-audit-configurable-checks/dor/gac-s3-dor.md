## Definition of Ready: Select a gate to see what it tests and where its rule lives

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s3.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s3-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s3-review-3.md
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
| Contract | Contract matches the ACs | ❌ | AC7 requires a tenant's own rule file to be shown only to that tenant. Tenant rule files do not exist until gac-s10, a later epic, so this story cannot build or honestly test that part. |
| H-E2E | Browser-dependent ACs | ✅ | Playwright is configured |
| H-ADAPTER | Injectable adapter wiring | — | None proposed |
| H-DESIGN | No colours outside DESIGN.md in touched files | ❌ | scripts/check-design-tokens.js fails on files this story must change. `src/web-ui/routes/journey.js` (link on a failed result) has colours outside DESIGN.md, and `src/web-ui/server.js` is failed for an issue number. |

---

## What has to happen

- Move the tenant-file clause of AC7 to gac-s10, and adjust the gac-s3 test plan to match.
- Resolve the design token block, as for gac-s2.

Warnings were not assessed because a hard block failed.
