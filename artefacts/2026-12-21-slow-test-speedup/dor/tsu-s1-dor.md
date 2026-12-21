## Definition of Ready: The command line threshold test file runs well inside the suite time limit

**Story reference:** artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md
**Test plan reference:** artefacts/2026-12-21-slow-test-speedup/test-plans/tsu-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-21

**Contract:** artefacts/2026-12-21-slow-test-speedup/dor/tsu-s1-dor-contract.md, reviewed against the ACs and test plan: every file the checks touch is in the contract and none is excluded. The only file excluded from change that a check reads is the source tree used for mutations, which is mutated in a scratch clone only.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs, tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | A review was run: see review/tsu-s1-review-1.md; no HIGH finding open |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | No upstream story; the nine checks cover AC1 to AC8 |
| H9 | Architecture constraints | ✅ | |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN | Browser, adapter, infrastructure, migration, design | — | Not applicable |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-OWNER | Owner confirmations C1 to C5 in reference/owner-confirmations.md | ⚠️ | Unanswered; the default scope assumes every recommendation. C1 and C2 change AC5, AC6 and the approach, so answers to them (or an explicit deferral recorded by the owner) are required before sign-off; C3 to C5 can follow |
| W-MACHINE | AC1 needs the owner's Windows machine | ⚠️ | The coding agent cannot measure it; the first measurement there may be over 30 seconds, in which case the second speed-up step in the contract applies |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: The command line threshold test file runs well inside the suite time limit — artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md
Test plan: artefacts/2026-12-21-slow-test-speedup/test-plans/tsu-s1-test-plan.md

Goal:
Make the nine checks in the test plan pass (mutation runs use GAC_NESTED_CHECKS=1). Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, verify completion, branch complete). The change is a test file, so the red step is the timing check on the unchanged file.

Constraints:
- Change only the files in the contract
- Keep the 76 test names, their count and their order
- Do not freeze copies of files other stories edit; read them live
- Remove the read intercept in a finally block
- Nested sibling suites run only when GAC_NESTED_CHECKS=1
- Mutation work happens in a scratch clone, never in the real source; delete scratch folders afterwards; never remove a folder link by deleting what it points at
- Open a draft pull request; do not mark it ready for review; name the story in the description
- On any ambiguity, comment on the pull request
- After the merge, write the definition of done (short-track stories still need it)

Oversight level: Low
```

## Sign-off

**Oversight level:** Low (it changes one test file and no behaviour of the product)
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-21. Given in conversation as "Yes" to "should C1 stay as proposed (definition-of-done only), or be widened to all seven gates with the spellings pinned from the state file, and do you sign off all three stories to be built?" (the three stories were gasb-s1, tsu-s1 and gac-s21), asked after the sign-off question for tsu-s1 had been put with a recommended answer to each of its items C1 to C5. The "Yes" is recorded as the sign-off of tsu-s1 on those recommended answers (C1 nested suites off by default behind GAC_NESTED_CHECKS=1; C2 replays read a reduced state through a temporary read intercept, guarded; C3 keep the 30 second target; C4 time the next slow files on Windows first; C5 one draft pull request); the owner did not answer C1 to C5 separately.

Question for the owner: As engineering lead, do you sign off tsu-s1 to be built?
