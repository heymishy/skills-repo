## Definition of Ready: List every gate and check in one language-neutral file

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s1.md
**Test plan reference:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s1-test-plan.md
**Review artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s1-review-2.md
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s1-dor-contract.md — reviewed against the ACs and test plan, no mismatch found.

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
| H8-ext | Schema dependencies | ✅ | No upstream story |
| H9 | Architecture constraints populated | ✅ |  |
| H-NFR, H-NFR2, H-NFR3 | NFR profile, no regulated clause, classification set | ✅ | Confidential |
| H-GOV | Discovery has a named approver | ✅ | Hamish King, Platform Owner; whether that is a non-engineering role is not verified |
| H-INF, H-MIG | Infrastructure and migration tracks | — | Not set for this story |
| H-E2E | Browser-dependent ACs | — | No screen |
| H-ADAPTER | Injectable adapter wiring | — | No adapter |
| H-DESIGN | Design tokens | — | No screen |

---

## Warnings

| # | Check | Status | Risk if proceeding | Acknowledged by |
|---|-------|--------|--------------------|-----------------|
| W1 | NFRs identified | ✅ | | |
| W2 | Scope stability declared | ✅ | Declared unstable | |
| W3 | MEDIUM review findings acknowledged | ✅ | None open for this story | |
| W4 | Verification script reviewed | ✅ | | Hamish King: "Yes please" to "Do the three scripts describe what you expect, and shall I run definition of ready for epic 1?" |
| W5 | No unaddressed uncertain test gaps | ✅ | | |

---

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: List every gate and check in one language-neutral file — artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s1.md
Test plan: artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s1-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Do not add scope, behaviour or structure beyond the tests and ACs.

Constraints:
- Follow the inner loop in order, reading each skill file: skills/branch-setup, skills/implementation-plan (save the plan under this feature's plans/ folder), skills/subagent-execution or skills/tdd (failing test first; spec and code quality review per task), skills/verify-completion, skills/branch-complete. A step is skipped only when the owner says so, and the skip is recorded in decisions.md.
- Plain Node.js; the list is data a checker in another language could read
- Do not change .github/governance-gates.yml, src/enforcement/gate-map.js, any SKILL.md or any EVAL.md
- Read .github/architecture-guardrails.md first (ADR-003 schema first, ADR-013 shared governance package)
- Open a draft pull request when tests pass; do not mark it ready for review
- On any ambiguity, comment on the pull request and leave it as draft

Oversight level: Medium
```

---

## Sign-off

**Oversight level:** Medium
**Sign-off required:** No formal sign-off; engineering lead awareness required
**Signed off by:** Hamish King, as engineering lead, 2026-12-17. Given in conversation as "Yes" to "As engineering lead, do you confirm gac-s1 is ready to build?"
