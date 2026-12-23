## Definition of Ready: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md
**Test plan reference:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2a-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-23
**Build order:** sarm-s1 (merged), then this story, then sarm-s2b, then sarm-s2c. sarm-s2b and sarm-s2c need the `findFeature` helper built here.

**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2a-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is in the contract or only read, and no file under "will NOT be built" has an assertion that requires an edit to it.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs (Given/When/Then), tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | review/sarm-s2a-review-1.md: no HIGH finding. A self-review by the author, not independent (see W-REVIEW) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | schemaDepends: [] (none). Every AC has at least one test; upstream sarm-s1 merged; no schema change |
| H9 | Architecture constraints | ✅ | Named: ADR-002, ADR-003, ADR-008, ADR-011, ADR-012, ADR-013, the CommonJS guardrail, the platform change policy, and the rule that `src/` does not require `scripts/` |
| H-ADAPTER | Injectable adapter wiring | ✅ | The `server.js` local-first branch is a wiring change: AC3 and T13 to T15 exercise the real function and assert observable outcomes, not only that a function was assigned |
| H-E2E, H-INF, H-MIG, H-DESIGN | Browser, infrastructure, migration, design | — | Not applicable (no browser spec in this story, no infrastructure, no migration, no layout change) |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |
| B2 | CSS-layout ACs | — | None |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-REVIEW | Independent review | ⚠️ | Written by the same session as the story; a second reader should check the file list and the `server.js` open point |
| W-CONSUMERS | `server.js` local-first consumers not enumerated | ⚠️ | T14 is completed at build after listing them (review finding 2a-M1) |
| W-ORDER | Register edits are sequential | ⚠️ | All three stories edit the register of `check-sarm-s1-reader-merge.js`; build in the order s2a, s2b, s2c |
| W-TRACE | Trace validation registration | — | The feature is already registered with `track: short` (owner question 7, done); sarm-s2a needs its own story entry in the state file, applied by the orchestrator |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a) — artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md
Test plan: artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2a-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete). The implementation plan must start with a task that lists the consumers of the local-first return value in src/web-ui/server.js, and name the server.js wiring as its own task.

Constraints:
- Change only the files in the contract; report a reader found that is not in it
- Nothing under src/ may require anything under scripts/
- Edit the guard test only in its register; remove only the eight converted entries and reclassify only the eight hidden-list readers, as AC5 lists
- Do not edit .github/pipeline-state.json, .github/pipeline-state-archive.json, the schema, scripts/archive-completed-features.js or scripts/lib/pipeline-state-loader.js
- Never check the trial branch out into the main checkout; use a scratch worktree
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds, tolerant of CRLF checkouts, and never freeze a copy of a file other stories edit; load server.js in a child process, never re-require it more than once in a process
- On any ambiguity, comment on the pull request
- After the merge, apply state bookkeeping on master, and write the definition of done (short-track stories still need it)

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium (production lookups in the web interface change; no write path changes)
**Sign-off required:** Engineering lead
**Signed off by:** Hamish King, as engineering lead, 2026-12-23. Given in conversation as "Sign off" to "As engineering lead, do you sign off sarm-s2a (web pages, adapters and approval lookups find archived features by slug; lists keep hiding them) to be built?" The question described 7 acceptance criteria, 22 planned tests, oversight Medium, and the open warnings (the review was written by the same AI session as the story and is not independent; the server.js consumers are listed as the first build task). The owner answers on the split (three stories) and the workflow (small script, separate PR) were given earlier the same day and are recorded in decisions.md.

Question for the owner: As engineering lead, do you sign off sarm-s2a to be built?
