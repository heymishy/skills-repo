# Definition of Done: The command line threshold test file runs well inside the suite time limit (tsu-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1223 | **Merged:** 2026-12-21 (merge commit f8571fc02)
**Story:** artefacts/2026-12-21-slow-test-speedup/stories/tsu-s1.md
**Test plan:** artefacts/2026-12-21-slow-test-speedup/test-plans/tsu-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-21-slow-test-speedup/dor/tsu-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

This story changes one test file and nothing the product runs, so there is no release record to set.

---

## AC Coverage

Layer: the evidence is the changed test file itself, the independent implementation review (`review/tsu-s1-implementation-review.md`) and the checks listed on the pull request. The test plan holds 9 checks (script comparisons and mutation runs), not plain Node test files.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the changed file alone prints `76 passed, 0 failed` each time and the longest run on each machine is under 30 seconds. Windows, builder: 76.9 s before and 13.5 to 16.8 s after (22 to 25 s while other Node processes ran); Linux: 48 s before and 5 to 9 s after. Post-merge run on master on the engineering lead's machine: 35.3 s on a first run with cold caches, then 12.8 s and 12.2 s on two further runs. | `integration-real-code` | The cold first run was over 30 seconds; the two warm runs and every earlier run were under it. The cold figure is recorded, not hidden. The runner's limit is 120 s, and the file was 77 to 107 s before |
| AC2 | ✅ | Criterion: the same 76 test names in the same order, all passing, before and after. A script compared the marker lines of the unchanged run with three runs of the changed file; the reviewer also diffed the 38 top-level name lines against the base commit. Only T66 changes meaning (default: the sibling suites exist; with `GAC_NESTED_CHECKS=1` they run). | `integration-real-code` | None beyond the accepted T66 change |
| AC3 | ✅ | Criterion: twelve earlier mutations M1 to M12 and three new ones M13 to M15 are each killed. All 15 killed (M13 and M14 by T58, M15 by T59; the table is in the review record). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: only the test file, the plan and the review record change in the pull request. The diff against master held exactly those three files. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: with no environment switch the three sibling files do not start and T66 asserts they exist; with `GAC_NESTED_CHECKS=1` T66 runs them and passes. Shown in the review record. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: the replays T58 and T59 read a reduced pipeline state only for calls that need the answer "feature not found"; the real state file is read in full where its bytes matter; the guard checks the replay feature and story ids; the read intercept is removed after every replay. Two low review findings (the id check, the removal assertion) were fixed. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: 76 of 76 on a fresh Linux clone and on a merge with current master. Linux (WSL Ubuntu 22.04): passes in 5 s on the merge with master, and 9 s at the final commit merged with a newer master. | `integration-real-code` | None |
| AC8 | ✅ | Criterion: no stored copy of a file other stories edit; the nearest neighbours `check-gac-s10c3a-base-rules-reader.js` and `check-gac-s1-check-list.js` pass unchanged. Confirmed in the review; the check list also passed with 56 checks on Linux. | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Cold run over the 30 second target (AC1):** one run on master after the merge took 35.3 s, the next two 12.8 s and 12.2 s. The first run was the first start in a freshly created worktree; the cause was not isolated.
2. **The pull request's first CI run failed for a reason outside this story:** three flake ledger tests failed because the ledger entry for `bri-s3.3` had passed its review date. It was fixed in its own pull request (#1221). The story's branch then had master merged in (no force push) and passed.
3. **Gate-advance stage story:** the story gasb-s1 (not yet built) must edit T59 of this same file; this change merged first, as the pull request asked.

## Test Plan Coverage

**Tests from plan implemented:** 9 of 9 checks.
**Independent review:** PASS. No high or medium finding; four low findings, two fixed and two accepted.
**Full suite in a disposable clone merged with master:** 960 files, 6 failed (three expired-ledger tests, now fixed by #1221, and three known load-related timing tests); `gac-s10c1b` passed under load.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| No product code changed | ✅ | AC4: only the test file and two artefacts changed. |
| Stays inside the runner's 120 s limit under load | ✅ | Timeout seen before (77 to 107 s alone); now 12 to 35 s alone. |

## Metric Signals

No metric signal is recorded; the benefit is fewer timeout failures in the full suite, which will show in later runs.
