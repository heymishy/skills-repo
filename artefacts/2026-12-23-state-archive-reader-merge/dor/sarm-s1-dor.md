## Definition of Ready: Every reader of the pipeline state file sees archived features and stories as well (sarm-s1)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
**Test plan reference:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s1-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-23

**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s1-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is either in the contract or only read, and none that a test asserts against is excluded (the only assertions on excluded files are the read-only byte comparisons in T15).

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs (Given/When/Then), tests, out of scope, benefit linkage, complexity | ✅ | |
| H7 | Review findings | ✅ | review/sarm-s1-review-1.md: no HIGH finding. The review is a self-review by the author, not independent (see W-REVIEW) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | Every AC has at least one test; no upstream story; no schema change |
| H9 | Architecture constraints | ✅ | Named: ADR-003, ADR-008, ADR-011, ADR-012, the CommonJS guardrail, the platform change policy, and constraints on read-only use and scope |
| H-E2E, H-ADAPTER, H-INF, H-MIG, H-DESIGN | Browser, adapter, infrastructure, migration, design | — | Not applicable (no UI, no injectable adapter, no infrastructure) |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-REVIEW | Independent review | ⚠️ | The review was written by the same session as the story; a second reader should look at the five known-reader list and the guard's heuristic before the build |
| W-OWNER | Owner questions in reference/owner-questions.md | ⚠️ | Six questions are open. None blocks sarm-s1 (the loader is read-only and the five readers are lookups only), but questions 3 to 5 decide sarm-s2's scope |
| W-SPLIT | sarm-s2 is not written | ⚠️ | 27 must-change readers (18 non-test, 9 test) remain. Archiving the further features on master before sarm-s2 is built would break them; the trial branch should stay unmerged until then. The full-suite failure list still to come may add readers |
| W-TRACE | Trace validation registration | ⚠️ | The feature folder has no discovery file by design. The feature must be registered in the pipeline state file with `track: short` (see the closing report) or `scripts/validate-trace.sh` fails its discovery check for the folder |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: Yes
Story: Every reader of the pipeline state file sees archived features and stories as well (sarm-s1) — artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
Test plan: artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s1-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete).

Constraints:
- Change only the files in the contract
- The loader reuses mergeState from scripts/archive-completed-features.js; do not copy it, do not edit it
- The loader never writes either state file and reads the archive file only when the active file has no match
- Edit the four existing tests only at their lookup lines; do not remove or loosen any assertion
- Do not edit .github/pipeline-state.json, .github/pipeline-state-archive.json or the schema
- Never check the trial branch out into the main checkout; use a scratch worktree for the trial-branch scenarios
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds on its own, tolerant of CRLF checkouts, and never freeze a copy of a file other stories edit
- On any ambiguity, comment on the pull request
- After the merge, write the definition of done (short-track stories still need it)

Oversight level: Medium
```

## Sign-off

**Oversight level:** Medium (it adds a shared loader that production lookups will use, and a guard test over the whole repository)
**Sign-off required:** Engineering lead awareness
**Signed off by:** Hamish King, as engineering lead, 2026-12-23. Given in conversation as "Sign off as recommended" to "As engineering lead, do you sign off sarm-s1 to be built on those recommended answers?" (the six recommended answers stated in that question, each taken as recommended: Q1 the archive file loaded lazily, only when a lookup misses; Q2 the connected-repository reader repo-work.js left out of scope; Q3 archived features hidden from boards and lists but still resolvable by slug; Q4 advance, gate-advance and init refuse on an archived feature with a clear message and never silently un-archive; Q5 built in the order sarm-s1, then sarm-s2, then the archive merged; Q6 validate-trace uses the merged view and the integrity script also validates the archive file). Owner questions 7 (registration as short track, already done) and 8 (the assurance-gate workflow, which belongs to sarm-s2) were not put to the owner in this sign-off. The review of this story was written by the same AI session that wrote it and is not independent; the owner was told this before answering.

Question for the owner: As engineering lead, do you sign off sarm-s1 to be built?
