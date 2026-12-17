## Definition of Ready: A story cannot be marked branch complete without its inner loop artefacts

**Story reference:** artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
**Test plan reference:** artefacts/2026-12-17-inner-loop-enforcement/test-plans/ils-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-17

## Contract

**What will be built:** one list of the inner loop artefacts in `governance/inner-loop-artefacts.json`; the branch complete gate reads it; the readiness template and skill, the branch complete skill and the skills that produce a listed artefact say what to write; the check list is updated where quoted lines move.
**What will NOT be built:** no judgement of an artefact's quality; no change to other gates.
**How each AC will be verified:** as the test plan's table.
**schemaDepends:** []
**Estimated touch points:** Files: governance/inner-loop-artefacts.json, src/enforcement/cli-outer-loop.js, templates/definition-of-ready-checklist.md, skills/definition-of-ready/SKILL.md, skills/branch-complete/SKILL.md, skills/implementation-plan/SKILL.md, skills/implementation-review/SKILL.md, governance/check-list.json, tests/check-ils-s1-inner-loop-record.js, tests/check-gav-s1-gate-advance-validation.js, tests/check-cdg7-gate-advance.js. Services: none. APIs: none.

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
| W4 | Verification script reviewed | ✅ | Hamish King: "1 yes" to "Is that what you expect?" about the check script |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: A story cannot be marked branch complete without its inner loop artefacts - artefacts/2026-12-17-inner-loop-enforcement/stories/ils-s1.md
Test plan: artefacts/2026-12-17-inner-loop-enforcement/test-plans/ils-s1-test-plan.md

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

Added to the estimated touch points: `src/enforcement/cli-gate-advance.js` and `skills/subagent-execution/SKILL.md`. In scope with them: the gate refuses a record for another story, and `skills gate-advance` writes only the fields that belong to the gate named. Approved by Hamish King on 2026-12-17: "Yes please" to "Shall I add the six files, including that restriction in ils-s1?"
