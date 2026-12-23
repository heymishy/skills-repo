## Definition of Ready: Every remaining reader and writer of the pipeline state file handles archived features correctly (sarm-s2)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2.md
**Test plan reference:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2-test-plan.md
**Track:** short
**Assessed by:** Claude Code (AI assistant)
**Date:** 2026-12-23

**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2-dor-contract.md, reviewed against the ACs and test plan: every file the tests touch or read is in the contract or only read, and no file under "will NOT be built" has an assertion that requires an edit to it.

## Hard Blocks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| H1 to H6 | Story format, ACs (Given/When/Then), tests, out of scope, benefit linkage, complexity | ✅ | Complexity 3 with unstable scope: see W-SPLIT-2 |
| H7 | Review findings | ✅ | review/sarm-s2-review-1.md: no HIGH finding. The review is a self-review by the author, not independent (see W-REVIEW) |
| H8, H8-ext | Test coverage, schema dependencies | ✅ | Every AC has at least one test (AC8's test is written but held); upstream story sarm-s1 is merged; no schema change |
| H9 | Architecture constraints | ✅ | Named: ADR-002, ADR-003, ADR-008, ADR-009, ADR-010, ADR-011, ADR-012, ADR-013, the CommonJS guardrail, the platform change policy, the rule that `src/` does not require `scripts/`, and constraints on exit codes and scope |
| H-E2E | Browser tests | ⚠️ | One browser spec (`fpd-s1-walkthrough-capture.spec.js`) is converted; it is run by hand against a scratch copy (verification script scenario 6), not in the unit chain (ADR-018) |
| H-ADAPTER | Injectable adapter wiring | ✅ | The `server.js` local-first branch is a wiring change: AC3 and T13 to T15 exercise the real function and assert observable results (archived and active features resolvable, list hides archived), not only that a function was assigned |
| H-INF, H-MIG, H-DESIGN | Infrastructure, migration, design | — | Not applicable (no infrastructure, no migration story, no UI or layout change; the dashboards are not edited) |
| H-NFR | NFRs | ✅ | In the story |
| H-GOV | Named approver in discovery | — | Short track has no discovery |
| B2 | CSS-layout ACs | — | None: no AC needs a browser to render layout |

## Warnings

| # | Check | Status | Risk if proceeding |
|---|-------|--------|--------------------|
| W4 | Verification script reviewed | ⚠️ | Not yet read by the owner |
| W-REVIEW | Independent review | ⚠️ | The review was written by the same session as the story; a second reader should look at the file list and the split proposal before the build |
| W-SPLIT-2 | The story is large | ⚠️ | About 40 files in eight groups. The review proposes sarm-s2a (helper, readers, `server.js`, guard register: AC1 to AC3, AC10, AC12), sarm-s2b (refusals, integrity, validate-trace: AC4 to AC6, AC9) and sarm-s2c (CI script, workflow, converted tests: AC7, AC8, AC11). The owner decides whether to split before signing |
| W-OWNER | Owner question 8 is open | ⚠️ | The assurance gate workflow row (AC8) is held. The story can be built without it only if the owner agrees to build it as a later step |
| W-SCOPE | Scope not yet confirmed by the full-suite failure list | ⚠️ | The guard register is the scope; the owner's full-suite list may add readers. A reader found at build that is not in the contract is reported, not edited |
| W-CONSUMERS | `server.js` local-first consumers not enumerated | ⚠️ | AC3's list check (T14) is completed at build after listing the consumers; see review finding 2-M2 |
| W-TRACE | Trace validation registration | — | The feature is already registered with `track: short` (owner question 7, done) |

## Coding Agent Instructions

```
## Coding Agent Instructions

Proceed: awaiting sign-off
Story: Every remaining reader and writer of the pipeline state file handles archived features correctly (sarm-s2) — artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2.md
Test plan: artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2-test-plan.md

Goal:
Make every test in the test plan pass, writing the failing tests first. Run the inner loop in full: read each skill file before its step (branch setup, implementation plan, test-driven development, verify completion, branch complete). The implementation plan must start with a task that lists the consumers of the local-first return value in src/web-ui/server.js and name the server.js wiring as its own task. Commit each group of the story separately.

Constraints:
- Change only the files in the contract; report a reader found that is not in it
- Nothing under src/ may require anything under scripts/; use src/enforcement/state-archive-lookup.js there and scripts/lib/pipeline-state-loader.js in scripts and tests
- The assurance gate workflow row is held until owner question 8 is answered; do not edit the workflow before that
- Refusals follow the exit codes in the story and write nothing; never un-archive silently
- Edit existing tests only at their lookup lines; do not remove or loosen any assertion
- Do not edit .github/pipeline-state.json, .github/pipeline-state-archive.json, the schema, scripts/archive-completed-features.js or scripts/lib/pipeline-state-loader.js
- Never check the trial branch out into the main checkout; use a scratch worktree
- Open a draft pull request; do not mark it ready for review; name the story in the description
- Keep the new test file under 30 seconds on its own, tolerant of CRLF checkouts, and never freeze a copy of a file other stories edit; load server.js in a child process, never re-require it more than once in a process
- On any ambiguity, comment on the pull request
- After the merge, apply state bookkeeping on master, and write the definition of done (short-track stories still need it)

Oversight level: High
```

## Sign-off

**Oversight level:** High (it changes commands that write the state file and the production lookups of the web interface, and touches a policy-governed workflow)
**Sign-off required:** Engineering lead
**Signed off by:** not signed off

Question for the owner: As engineering lead, do you sign off sarm-s2 to be built (and do you want it split as proposed in W-SPLIT-2, and what is your answer to owner question 8)?
