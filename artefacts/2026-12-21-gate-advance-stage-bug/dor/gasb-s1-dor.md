## Definition of Ready: A definition-of-done gate advance moves the story to the definition-of-done stage

**Story reference:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan reference:** artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-21-gate-advance-stage-bug/dor/gasb-s1-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch is in the contract and none is excluded.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | A review was run anyway: see review/gasb-s1-review-1.md; no HIGH finding open |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | No upstream story |
| H9 | Architecture constraints | ✅ | |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN | Browser, adapter, infrastructure, migration, design | — | Not applicable |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-OWNER | Owner confirmations C1 to C6 in reference/owner-confirmations.md | ⚠️ | Unanswered; the default scope assumes every recommendation. A different answer changes the contract before the build |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: awaiting sign-off
Story: A definition-of-done gate advance moves the story to the definition-of-done stage — artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
Test plan: artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete).

Constraints:
- Change only the files in the contract
- Stage defaults only for the definition-of-done gate unless the owner answered the confirmations otherwise
- A stage the caller names is never replaced
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds on its own, tolerant of CRLF checkouts, and never freeze a copy of a file other stories edit
- On any ambiguity, comment on the pull request
- After the merge, write the definition of done (short-track stories still need it)

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium (it changes what an enforcement command writes)
**Sign-off required:** Engineering lead awareness
**Signed off by:** not signed off. Proceed: awaiting sign-off.

Question for the owner: As engineering lead, do you sign off gasb-s1 to be built?
