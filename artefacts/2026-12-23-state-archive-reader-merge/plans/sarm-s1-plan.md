# Implementation plan: sarm-s1 (every reader of the pipeline state file sees archived features and stories)

**Story:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
**Test plan:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s1-test-plan.md
**Branch:** feature/sarm-s1 (worktree .worktrees/sarm-s1, from master at 89944cb36)

## Tasks

1. Write the failing guard and loader tests in tests/check-sarm-s1-reader-merge.js, with the register of readers classified from the scan and the reader inventory. Commit red and record the counts below.
2. Build scripts/lib/pipeline-state-loader.js: loadActive, loadMerged, findFeature, findStory, read-only, mergeState required from scripts/archive-completed-features.js, the archive read only on a lookup miss, a missing or malformed archive treated as a miss, an optional injected readFile for counting reads.
3. Change the lookup in src/enforcement/governance-package.js (checkHGates) to use findStory.
4. Change the lookups only in tests/check-kfd1-..., check-psh-s1-..., check-sri-s1-... and check-gpa-sc03-... (T5) to use the loader. No assertion removed or loosened.
5. Run green: the new file and the five fixed tests alone on this checkout and on a scratch worktree of the trial branch, plus the neighbouring checks named in the brief.

## Deviations from the test plan (recorded up front)

- T15 does not compare files with origin/master (a rule for this build forbids any test comparing with origin/master). It asserts instead that the loader requires the archive script, holds no copy of the merge body and contains no write call; the byte-identical check of the three unchanged files is done by hand with git diff in the verification script (scenario 2).
- The wall-clock assertion is a 60 second hang guard, not 30 seconds; the file's own timing is reported.
- The guard scans .js files only. sarm-s2 readers that are not .js files, or that the textual scan cannot see (state handed in by a caller), are held in a second list (UNSCANNED_PENDING) that is checked for existence and against the inventory.
- Loader tests use a folder under the operating system temporary directory rather than one under the repository (the loader has no path guard).

## Red counts

tests/check-sarm-s1-reader-merge.js with the child-process runs skipped (SARM_S1_SKIP_CHILD_RUNS=1): 9 passed, 16 failed, before the loader and the five edits exist.

## Green results

tests/check-sarm-s1-reader-merge.js: 25 passed, 0 failed (T16b is a hang guard); about 3.5 seconds alone, including the child runs of the four reader tests and check-gpa-sc03. The five fixed tests, check-gac-s22, check-gac-s17a, check-gasb-s1, scripts/check-gate-list.js and scripts/check-pipeline-state-integrity.js all exit 0 on this checkout (each under 5 seconds). On a scratch worktree of the trial archive branch, kfd1, psh-s1, sri-s1, cat-s6 and gpa-sc03 all exit 1 before the change and exit 0 after it; the new test file also passes there; node bin/skills validate --story gpa-sc-01-trace-contract --ci reports 9 passed, 0 failed there. The scratch worktree was removed afterwards.

## Fix round after the implementation review (2026-12-23)

Finding H1: `governance-package.js` now uses `src/enforcement/state-archive-lookup.js` (no scripts dependency). Finding M1: `mergeWith` in the loader catches a throwing merge and treats the archive as a miss. Finding L2: skipped child runs print a SKIPPED line. New tests M1, H1 (layout with `src/enforcement` only) and H1b (parity with the loader); the guard also accepts a reference to `state-archive-lookup` as archive-aware. See decisions.md, Decision 5.
