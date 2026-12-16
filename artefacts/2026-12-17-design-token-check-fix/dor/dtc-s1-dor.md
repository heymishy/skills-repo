## Definition of Ready: The design colour check fails only on colours a change adds

**Story reference:** artefacts/2026-12-17-design-token-check-fix/stories/dtc-s1.md
**Test plan reference:** artefacts/2026-12-17-design-token-check-fix/test-plans/dtc-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Contract:** artefacts/2026-12-17-design-token-check-fix/dor/dtc-s1-dor-contract.md, reviewed against the ACs and test plan, no mismatch found.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | Short track: no review |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | No upstream story |
| H9 | Architecture constraints | ✅ | |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN | Browser, adapter, infrastructure, migration, design | — | Not applicable |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not confirmed as read by the owner; accepted with the sign-off |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: The design colour check fails only on colours a change adds — artefacts/2026-12-17-design-token-check-fix/stories/dtc-s1.md
Test plan: artefacts/2026-12-17-design-token-check-fix/test-plans/dtc-s1-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first.

Constraints:
- Change only the three files in the contract
- Open a draft pull request; do not mark it ready for review
- On any ambiguity, comment on the pull request

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium (it changes what a governance gate fails on)
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "Yes" to "Do you sign off dtc-s1 to be built, as engineering lead?"
