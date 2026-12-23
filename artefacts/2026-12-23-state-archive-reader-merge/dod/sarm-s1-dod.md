# Definition of Done: every reader of the pipeline state file sees archived features and stories as well, part 1 (sarm-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1246 | **Merged:** 2026-12-23 (merge commit 5d3f0ee06f2fb8b6ef75b6caab7fd7d9a4f3fb95; draft pull request opened by Claude Code, merged by the owner)
**Story:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md (track: short, flat story; sarm is short for state archive reader merge)
**Test plan:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-23

**Outcome:** COMPLETE WITH DEVIATIONS

The story is merged and all ten acceptance criteria (ACs) are evidenced, but the outcome carries deviations: the fix round was not independently re-reviewed, one source file was added to the contract after sign-off, the test file grew from the 24 planned tests to 35, one planned check (T9c, the trial-branch run) is a manual step the owner still owns, and the wider goal of the feature is not yet reached (see "What this story does not do"). `releaseReady` is not set for this story; it was not asked for.

## What this story does not do

The story fixes the five readers named at the start and adds the guard. About 27 further readers (scripts, the assurance-gate workflow, validate-trace scripts, the web server local-first branch, dashboards) belong to sarm-s2, which is not yet written. Until sarm-s2 is merged and the full suite is clean on the archive trial branch, the archive branch (`chore/archive-completed-features-2026-12-23`) must not reach master.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-sarm-s1-reader-merge.js` (35 tests, verified by running it on master after the merge: 35 passed, 0 failed), plus the four edited existing test files and `check-cat-s6-regression-verification`, run as child processes by that file. Test numbers below come from the test plan and the independent review record; where only a group is established the group is named. The review names the builder's first 25 tests (T1 to T16 including the lettered ones), its added tests R1 to R7, and the fix-round tests M1, H1 and H1b.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion (Acceptance Criterion 1): features and stories in the active file are returned with `archived: false` and the archive is not read. Passes (T1, T2, T2b; R1 adds lookup by id in either file). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: archived features and stories are found with `archived: true`, both partial-archive shapes work, and an unknown id returns `null`. Passes (T3 to T6; R2 prototype-named slugs, R3 `loadMerged` with an archive, R5 precedence when in both files). | `integration-real-code` | A feature present in both files with a partial archive is returned by `findFeature` as the active object without the archived stories (design limit of reading the archive on a miss only; `findStory` and `loadMerged` do see them) |
| AC3 | ✅ | Criterion: the four exports modify neither file and return copies. Passes (T7, T8). The review notes the copy-related mutations are equivalent because every call parses the files afresh. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: an absent, empty or invalid archive is a miss and never throws. Passes (T9, R4 for a non-list `features`, M1 for a null entry after the fix round). | `integration-real-code` | M1 was a finding (a valid-JSON archive with a null entry made the loader throw) and was fixed in the fix round; see Scope Deviations |
| AC5 | ✅ | Criterion: `kfd1` (check-kfd1-kanban-card-and-detail-page-cx), `psh-s1` (check-psh-s1-schema) and `sri-s1` (check-sri-s1-story-registration-integrity) look up through the loader and pass on master files and on the trial branch's files; `cat-s6` (check-cat-s6-regression-verification) passes unchanged. Passes on master (T9b, T9d). The independent reviewer ran all five on the trial layout (a scratch worktree of the archive branch at 1efc45514 with the changed files overlaid) and they passed. | `integration-real-code` | T9c (the trial-branch run) is a manual step outside the unit file: run by the reviewer once, not re-run after the merge; the owner's own full-suite run on the trial branch has not been done |
| AC6 | ✅ | Criterion: a signed-off story found only in the archive takes the same skip path in `checkHGates`, and `check-gpa-sc03-cli-validate-ci` passes. Passes (T9e, T9f, T9g). The reviewer also ran `node bin/skills validate --story gpa-sc-01-trace-contract --ci` on the trial layout: exit 0 with the SKIP line. | `integration-real-code` | The lookup behind this path was changed in the fix round to the self-contained `src/enforcement/state-archive-lookup.js` (Decision 5), which the contract did not list; see Scope Deviations |
| AC7 | ✅ | Criterion: the guard scans `src/`, `scripts/`, `bin/`, `.github/scripts/` and `tests/`, flags unregistered readers, and fails on a stale register. Passes (T10 to T12; R6 planted-reader shapes, R7 register class and reason). | `integration-real-code` | Guard blind spots L1 are accepted, not fixed (see Test Plan Coverage); scanning `bin` is currently a no-op because `bin/skills` has no `.js` extension |
| AC8 | ✅ | Criterion: a planted reader of the active file alone is flagged and a planted loader user is not. Passes (T13, T14, T14b; R6). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the two state files and `scripts/archive-completed-features.js` are byte-identical to master. Checked by `git diff` against `origin/master` in the independent review (no change to any of the three). T15 asserts only that `mergeState` is still exported and reused, which is weaker than a byte comparison. | `integration-real-code` and `manual-diff` | The test covers reuse of `mergeState`; the byte comparison itself is the reviewer's diff check and the verification script, not an automated assertion |
| AC10 | ✅ | Criterion: the file is picked up by `scripts/run-all-tests.js`, passes, and finishes in under 30 seconds on its own; the edited tests still pass. Passes (T16, T16b hang guard; the full suite of 982 files ran the file). Timings: about 3.5 seconds warm, 28 seconds on a cold trial layout (review addendum). A run of the file in a fresh worktree on master during this assessment took 38 seconds and passed (35 passed, 0 failed). | `integration-real-code` | The 30 second limit holds warm but not on a cold first read of the 2 MB archive file on this machine; the review flagged the thin margin (L3 note) |

---

## Source Issue Closure

No source issue is recorded for this story.

---

## Scope Deviations

1. **Contract addition (Decision 5).** The fix round added `src/enforcement/state-archive-lookup.js`, which the signed-off DoR contract did not list, under the standing delegation for mechanical contract additions. `src/enforcement/governance-package.js` now uses it instead of requiring `scripts/lib/pipeline-state-loader`, because the independent review found that the scripts require broke `check-gac-s10c3b-ci-report` (five tests: T46, T49, T50, T51, T63) in layouts that copy `src/enforcement` but have no `scripts/` folder. Decision 5 in `artefacts/2026-12-23-state-archive-reader-merge/decisions.md` is open to the owner's review. This is the owner's call; it is not closed by this assessment.
2. **The fix round was not independently re-reviewed.** The first build had an independent review (verdict FAIL until H1 was fixed). The fix round (self-contained lookup, null archive entry no longer throwing, a visible SKIPPED line for the skip switch) was written by the same AI session that built the story. It has its own tests (M1, H1, H1b) but no second reviewer. The review record's verdict stays subject to a re-review through the owner's process.
3. **Null-entry behaviour difference.** If an archive contains a null entry, the scripts loader (`scripts/lib/pipeline-state-loader.js`) treats the whole archive as a miss, so valid archived features in the same file are not found. The new self-contained lookup skips only the bad entry. H1b (parity on every archive shape) pins the shapes it covers; both are acceptable for a corrupt file, but they differ.
4. **Tests added after the plan.** The plan listed 24 tests (23 automated). The builder wrote 25; the reviewer added R1 to R7 (32 tests); the fix round added M1, H1 and H1b (35 tests).
5. **Four existing test files edited**, as the contract listed: `check-kfd1`, `check-psh-s1`, `check-sri-s1` and `check-gpa-sc03` change only their lookup lines. The review found no assertion removed or weakened. `check-sri-s1` leaves `REAL_STATE_PATH` declared and unused, which is harmless.

## Test Plan Coverage

**Tests from plan implemented:** 24 planned, 35 built (see Scope Deviations item 4). T9c is a manual step in the verification script, not an automated test.
**Tests passing:** 35 / 35 in `tests/check-sarm-s1-reader-merge.js`, confirmed by running the file on master after the merge. The review addendum also records `check-gac-s10c3b` 78 passed after the fix.
**Red-first:** the builder committed the red test (f5903b73c) before the green commit (23b06c504). The review record and the pull request body do not state a count of failing tests at the red stage; the count is not established here.
**Independent review:** first build FAIL until H1 (a neighbouring test broken), then fixed. Findings: H1 (high, fixed), M1 (medium, fixed), L2 (low, fixed), L1 and L3 (low, accepted). L1 is the guard blind spots: a state file name split across string pieces, a function that receives the state as a parameter, a comment that mentions the loader exempting a whole file, `.mjs` and `.ts` readers, and extensionless files. L3 is two behaviour differences in the converted lookups (`checkHGates` now uses the first matching story only; the `psh-s1` helper now matches `id` or `slug`), neither changing a result on today's data. The fix round was not re-reviewed (Scope Deviations item 2).
**Mutation testing:** 64 mutations ran (33 loader, 6 governance-package, 25 guard). First run: 40 killed, 24 survived. After the added tests R1 to R7, 9 more were killed (49 killed in all); 15 remain, which the reviewer classes as equivalent mutants or assertions that cannot fail without a failing neighbour. The fix-round tests were not mutation-tested.
**Linux check:** the Linux (WSL) merge check passed: sarm 35, gac-s10c3b 78, psh-s1 6, sri-s1 10, gpa-sc03 13, and kfd1 run with no failures (from the pull request body).
**Full suite:** on the branch merged with master, 982 files, 1 failed: `check-pcr-s1-test-runner`, a known timing test that fails under load and passes alone (from the pull request body).
**Pull request checks (`gh pr checks 1246`, all pass):** Core browser tests, Cross-tenant isolation spec (20 times repeat), Lint typecheck test build, Playwright end-to-end smoke tests, Run assurance gate, Scenario A end-to-end (staging), Scenario B end-to-end (staging), Validate traceability chain, Watermark gate (evaluation regression detection).
**Not run, and by whom:** the full suite on the archive trial branch with these changes applied (the owner, using the full-suite failure list they are sending); the T9c trial-branch run after the merge (the owner or the next story's builder); a second independent review of the fix round (the owner's review process).

## NFR Check

| NFR (Non-Functional Requirement) | Satisfied? | Evidence |
|-----|-----------|----------|
| Read-only: no write to either state file | ✅ | T7 and the reviewer's mutation L08 (a write call added) killed; AC9 diff check. |
| Archive text never appears in an error | ✅ | Reviewer probe with a secret marker text: no throw, no message (before the fix round); M1 and H1b cover the fix-round paths. |
| Under 30 seconds alone | ⚠️ | About 3.5 seconds warm, 28 seconds cold in the review, 38 seconds in one fresh-worktree run during this assessment; see AC10. |
| Shared governance package stays self-contained (ADR-013) | ✅ | H1 runs the check from a copy of `src/enforcement` with no `scripts/` folder and passes. |

## Metric Signals

The story's metric is the number of tests and tools that fail with "feature not found" or "story not found" after features move to the archive file (five known on the trial branch, target none). The five known readers now pass on master and on the reviewer's trial layout, but the metric is measured by the full suite on the trial branch, which has not been run. No metric signal is recorded as achieved yet.

## Follow-ups

- Write and deliver sarm-s2 (the remaining readers) before the archive branch reaches master.
- Owner review of Decision 5 (the self-contained lookup and its contract addition) and a second independent review of the fix round.
- Owner full-suite run on the archive trial branch with these changes applied.
- Optional later tightening of the guard (L1): strip comments before the exemption check, and handle split file names and `.mjs` or `.ts` readers.
- Decide whether the null-entry behaviour difference between the two loaders should be aligned.
