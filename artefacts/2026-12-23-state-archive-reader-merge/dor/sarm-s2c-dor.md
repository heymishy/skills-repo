## Definition of Ready: The assurance gate and the remaining tests find archived features, and the guard register is empty (sarm-s2c)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2c.md
**Test plan reference:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2c-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-23
**Build order:** sarm-s1 (merged), sarm-s2a, sarm-s2b, then this story. It needs the `findFeature` helper from sarm-s2a and the register burn-down of sarm-s2a and sarm-s2b done first. Its pull request is separate from the other two.

**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2c-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is in the contract or only read, and no file under "will NOT be built" has an assertion that requires an edit to it.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs (Given/When/Then), tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | review/sarm-s2c-review-1.md: no HIGH finding. A self-review by the author, not independent (see W-REVIEW) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | Every AC has at least one test or a named pull request check (AC2's live proof); upstream sarm-s1 merged; sarm-s2a and sarm-s2b must merge first; no schema change |
| H9 | Architecture constraints | ✅ | Named: ADR-002, ADR-003, ADR-008, ADR-009, ADR-010, ADR-011, ADR-012, ADR-013, the CommonJS guardrail, the platform change policy, and the rule that pull request values reach scripts through environment variables or arguments |
| H-E2E | Browser tests | ⚠️ | One browser spec is converted; it is run by hand against a scratch copy (verification script scenario 4), not in the unit chain (ADR-018) |
| H-ADAPTER, H-INF, H-MIG, H-DESIGN | Adapter, infrastructure, migration, design | — | Not applicable (no injectable adapter; the workflow change is covered by its own contract row and owner review) |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |
| B2 | CSS-layout ACs | — | None |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-REVIEW | Independent review | ⚠️ | Written by the same session as the story; a second reader should check the five workflow steps against the script's lookups |
| W-WORKFLOW | A required check workflow changes | ⚠️ | A mistake blocks every pull request; the story limits the change to five steps, compares with master line by line, and requires the check to be green on its own pull request. Owner review as for a policy-governed file |
| W-ORDER | Register edits are sequential, and sarm-s2a and sarm-s2b must merge first | ⚠️ | Out-of-order builds conflict on the register |
| W-SCOPE | Scope may grow from the full-suite failure list | ⚠️ | A reader found at build that is not in the contract is reported, not edited |
| W-TRACE | Trace validation registration | — | The feature is registered with `track: short`; sarm-s2c needs its own story entry in the state file, applied by the orchestrator |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: awaiting sign-off
Story: The assurance gate and the remaining tests find archived features, and the guard register is empty (sarm-s2c) — artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2c.md
Test plan: artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2c-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete). Name the workflow change as its own task, after the script and its tests.

Constraints:
- Start only after sarm-s2a and sarm-s2b are merged
- Change only the files in the contract; report a reader found that is not in it
- The workflow changes in the five state-reading steps only; pass pull request values through env or arguments; keep triggers, permissions and every other step as on master
- Open this story's pull request on its own, a draft; do not mark it ready for review; name the story in the description; the assurance gate check must be green on it and the owner reviews the workflow change
- Edit the guard test only in its register, as AC4 lists; edit existing tests only at their lookup lines and keep every assertion
- Do not edit .github/pipeline-state.json, .github/pipeline-state-archive.json, the schema, scripts/archive-completed-features.js or scripts/lib/pipeline-state-loader.js
- Never check the trial branch out into the main checkout; use a scratch worktree
- Keep the new test file under 30 seconds, tolerant of CRLF checkouts
- On any ambiguity, comment on the pull request
- After the merge, apply state bookkeeping on master, and write the definition of done (short-track stories still need it)

Oversight level: High
```

## Sign-off

**Oversight level:** High (it changes a required check workflow)
**Sign-off required:** Engineering lead
**Signed off by:** not signed off

Question for the owner: As engineering lead, do you sign off sarm-s2c to be built?
