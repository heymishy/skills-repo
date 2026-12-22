# Review report: sarm-s1 (every reader of the pipeline state file sees archived features and stories as well)

**Story slug:** sarm-s1
**Review date:** 2026-12-23
**Run:** 1
**Story file:** `artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md`
**Track:** short (no discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/reader-inventory.md`)
**Categories run:** A, B, C, D, E; F, G and H are not applicable (no journey, skills or journeys route test file is in scope)

## Independence statement

This review was written by the same assistant session that wrote the story and the test plan, one pass later. It is a self-review, not an independent one, and it cannot catch a misreading the author made twice. The owner or a second reviewer should treat the findings below as a checklist the author ran, not as a second opinion. The definition of ready records this limit as a warning (W-REVIEW).

## FINDINGS

**HIGH: none.**

### MEDIUM

**1-M1 (Category C, AC quality): AC7's guard is a textual heuristic and says so only in the test plan.** A reader that builds the file name from pieces, or reads through a helper in another file, is invisible to it. Recommended action taken: the story's AC7 requires stale-entry failure and the test plan's "Coverage gaps" and `decisions.md` record the limit. Remaining risk: accepted, paired with the owner's full-suite run.

**1-M2 (Category B and D, scope stability): the sarm-s2 scope is not fixed.** The story says so in its complexity block and lists what sarm-s2 will hold, but about 5 rows of the inventory are verify-at-build and 7 depend on owner answers. Recommended action taken: the inventory marks each row; the DoR lists the owner questions as an open warning.

**1-M3 (Category E, architecture): the loader sits in `scripts/lib/` and is required from `src/enforcement/`.** There is precedent (`src/modules/incident-recorder.js` and `src/modules/triage-drafter.js` require `scripts/lib/incident-store`), so no guardrail is broken, but `src/` depending on `scripts/` means the platform change policy covers both. Recommended action taken: the contract has a separate row for each governed path.

**1-M4 (Category C): AC5 and AC6 depend on a manual run against the trial branch's files.** The unit file cannot hold a 1.8 MB copy and must not freeze one. Recommended action taken: the test plan puts that run in the verification script (scenario 4) and gives the unit file synthetic equivalents (T9e, T9f).

### LOW

**1-L1 (Category A):** the benefit metric counts "five known" failures from the owner's trial run; the review confirmed all five pass on today's master (run on 2026-12-23: kfd1, psh-s1, sri-s1, cat-s6, gpa-sc03 all exit 0), so the baseline "fails after archive, passes before" is consistent.

**1-L2 (Category C):** AC2 combines three archive shapes in one criterion; the test plan splits them into T3 to T6, so each is tested separately.

**1-L3 (Category D):** the guard scans `tests/` as well as production code, so it also flags tests; the inventory shows 134 of 154 test files are fixture-only, so the register stays short (about 20 test entries). If the heuristic flags many more at build time, the build should refine the "writes its own state" rule rather than register them one by one, and say so on the pull request.

**1-L4 (Category A):** the `archived: true` marker `mergeState` adds is not in `pipeline-state.schema.json`; irrelevant while nothing is written back (AC3), recorded so sarm-s2 does not write a merged object.

### Claims verified against the code

- `mergeState` exists and is exported from `scripts/archive-completed-features.js`; it handles fully archived features, `completedStories` partial archives and `stories` partial archives, and marks merged stories `archived: true`.
- The cause of the gpa-sc03 failure: `checkHGates` looks the story up in the active file, misses, and falls through to the DoR search and H1 story-file check (read at `src/enforcement/governance-package.js` lines 262 to 330).
- `src/modules/incident-recorder.js` requires from `scripts/lib/`.
- The five tests pass today on master.

## Verdict

**Pass with no HIGH finding** (self-review, not independent). Four MEDIUM findings are addressed or accepted as recorded above.
