## Definition of Ready: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (sarm-s2b)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md
**Test plan reference:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2b-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-23
**Build order:** sarm-s1 (merged), sarm-s2a, then this story, then sarm-s2c. This story needs the `findFeature` helper from sarm-s2a.

**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2b-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is in the contract or only read, and no file under "will NOT be built" has an assertion that requires an edit to it.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs (Given/When/Then), tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | review/sarm-s2b-review-1.md: no HIGH finding. A self-review by the author, not independent (see W-REVIEW) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | schemaDepends: [] (none). Every AC has at least one test; upstream sarm-s1 merged, sarm-s2a must merge first; no schema change |
| H9 | Architecture constraints | ✅ | Named: ADR-002, ADR-003, ADR-008, ADR-011, ADR-012, ADR-013, the CommonJS guardrail, the platform change policy, and the rule that `src/` does not require `scripts/` |
| H-ADAPTER | Injectable adapter wiring | ✅ | No new injectable adapter; the writer adapter's existing factory is tested with a temporary root |
| H-E2E, H-INF, H-MIG, H-DESIGN | Browser, infrastructure, migration, design | — | Not applicable |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |
| B2 | CSS-layout ACs | — | None |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-REVIEW | Independent review | ⚠️ | Written by the same session as the story; a second reader should check the exit codes and the partial-archive case |
| W-ORDER | Register edits are sequential, and sarm-s2a must merge first | ⚠️ | Out-of-order builds conflict on the register and lack `findFeature` |
| W-INTEGRITY | Integrity script cross-story rules not fully read | ⚠️ | Confirmed at build (T16b); the story is amended if a rule is found |
| W-TRACE | Trace validation registration | — | The feature is registered with `track: short`; sarm-s2b needs its own story entry in the state file, applied by the orchestrator |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (sarm-s2b) — artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md
Test plan: artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2b-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete).

Constraints:
- Start only after sarm-s2a is merged; use its findFeature
- Change only the files in the contract; report a reader or writer found that is not in it
- A refusal writes nothing and never un-archives; exit codes 8, 8 and 2 as stated
- Nothing under src/ may require anything under scripts/
- Edit the guard test only in its register, as AC5 lists
- Do not edit .github/pipeline-state.json, .github/pipeline-state-archive.json, the schema, scripts/archive-completed-features.js or scripts/lib/pipeline-state-loader.js; never run advance against the real state file while testing
- Never check the trial branch out into the main checkout; use a scratch worktree
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds, tolerant of CRLF checkouts
- On any ambiguity, comment on the pull request
- After the merge, apply state bookkeeping on master, and write the definition of done (short-track stories still need it)

Oversight level: High
```

## Sign-off

**Oversight level:** High (it changes commands that write the state file)
**Sign-off required:** Engineering lead
**Signed off by:** Hamish King, as engineering lead, 2026-12-23. Given in conversation as "Sign off" to "As engineering lead, do you sign off sarm-s2b (state-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks) to be built?" The question described 7 acceptance criteria, 21 planned tests, build after sarm-s2a (merged), the refusal exit codes, the guard floor now named in the contract, and that the review is by the same AI session as the story and is not independent.

Question for the owner: As engineering lead, do you sign off sarm-s2b to be built?
