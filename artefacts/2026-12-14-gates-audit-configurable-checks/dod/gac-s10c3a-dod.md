# Definition of Done: Read the rule file from the base branch for the continuous integration report (gac-s10c3a)

**PR:** https://github.com/heymishy/skills-repo/pull/1216 | **Merged:** 2026-12-21 (merge commit fd6b98829)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10c3a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10c3a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10c3a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-21

**Outcome:** COMPLETE WITH DEVIATIONS

**RELEASE RULE (read first): `releaseReady` is recorded as `false` for this story.** The reader is inert on its own: nothing reads its exit codes 1, 3 and 4 and no report calls it until gac-s10c3b (the advisory report that judges the base branch file) is built. It is released together with gac-s10c3b. The reader has only been exercised from the command line and by tests in temporary git repositories; it has never run in a real continuous integration (CI) job against real GitHub, and no workflow file was edited.

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. I re-ran on merged master (with `NODE_PATH` pointing at the main checkout's `node_modules`): `tests/check-gac-s10c3a-base-rules-reader.js` 45 passed, 0 failed (20 seconds alone, against the suite runner's 120 second per-file limit); `node scripts/check-gate-list.js` OK, 124 entries match; `tests/check-gac-s10c1b-cli-thresholds.js` 76 passed, 0 failed (about 87 seconds alone). All tests use temporary local git repositories; none reaches real GitHub.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: an unresolvable ref exits 2 with nothing on standard output, and no `--ref` exits 2 with one line on standard error. T10 (unresolvable ref and failing ls-tree in the module), T14 (no `--ref`), T15 and T15b (a ref beginning with a dash is a usage error, refused before any git call; T15b was added after the independent review to kill two survivors) and T16 (command line, unresolvable ref) pass. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a base branch without the file exits 1 with nothing on standard output; a fault inside the script (such as git not starting) exits 2, not 1. T5 (empty ls-tree is absent), T17 (command line, no file), T18 (git cannot be started), T19 (a fault inside main exits 2) and T11 (a process that did not start counts as a failed call) pass. | `integration-real-code` | None |
| AC3 | ✅ | Criterion: a failing `git show` call, or a failing size call, gives `ref-unavailable`, and the script exits 2; also with a real repository whose blob object file is removed. T8 (only git show fails), T9 (only the size call fails), T12 (non-numeric size output) and T20 (real repository, missing blob object) pass. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a plain file, run from a sub-folder, exits 0 with standard output equal to the file's bytes exactly, no added newline, including a byte order mark and invalid UTF-8; the module returns a Buffer. T13 (Buffer returned unchanged), T21 (sub-folder, byte for byte) and T22 (line endings not converted) pass; T23 covers the default file and `--file`; T27 covers an executable file. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a folder, a submodule entry or a symbolic link gives exit 3 with nothing on standard output and `not-a-file`. T6 (mode decides the outcome), T24 (folder), T25 (submodule entry created without network) and T26 (symbolic link) pass. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a 2 MB file gives exit 4 and `too-large`; exactly 1048576 bytes is read. T7 (limit and its edge), T28 (2 MB is too-large), T29 (exactly 1048576 bytes is read) and T30 (one byte over) pass. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: the unwired `readBaseBranchFile` throws exactly `Adapter not wired: readBaseBranchFile. Call setReadBaseBranchFile() with a real implementation before use.` T2 passes. | `unit` | None |
| AC8 | ✅ | Criterion: a child process in a temporary copy of the install calls `wireBaseRulesReader(<install dir>)` then `readBaseBranchFile` for two refs and gets each branch's own bytes; `bin/skills` contains the one wiring call. T3 (setter delegates), T32 (two refs, two different results), T33 (follows the root it is given, unknown refs reported) and T34 (the one call, inside the `--ci` branch) pass. | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the git calls appear once, in the module; the script calls `readBaseFile` and holds none of the git words. T4 (the four git calls, in order), T35 (once, in the module), T36 (layering) and T1 pass. | `integration-real-code` | One test scope change, see Scope Deviations |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **T36 scope change (one edit outside the contract, test only).** The layering check now asserts that nothing under `src/enforcement/` requires from `scripts/`; it was `src/`. The reason is that `src/modules/incident-recorder.js` on master already requires `scripts/lib/incident-store`, so the wider check could never pass. The independent reviewer accepted it; recorded as a mechanical test isolation change under the owner's standing instruction. The story's own rule (no production module under the shared governance package requires `scripts/`) is still checked.
2. **T40 reduction.** To bring the test file under the runner's per-file limit, T40 no longer nests a run of `tests/check-gac-s10c1b-cli-thresholds.js` by default, because the suite already runs that file. It asserts instead that three working-copy report lines in `bin/skills` appear once each, unchanged. Setting `GAC_NESTED_CHECKS=1` restores the nested run. All 45 assertions were kept.
3. **Test count.** 45 assertions (T15b was added after the independent review).

## Test Plan Coverage

**Tests from plan implemented:** 45 / 45
**Tests passing in CI:** 45 / 45 implemented, and all PR checks passed on GitHub, including Scenario A and Scenario B.

**Red-first:** before any source edit the story test file ran 4 passed, 40 failed.
**Independent review:** PASS, no high or medium findings. 19 mutations were tried: 15 killed, two equivalent survivors (no observable difference), and two dash-leading-ref survivors killed by T15b added after the review.
**Full suite in a clone after the speed fix:** 955 files, 3 failed, all known timing tests (`check-pcr-s1-test-runner`, `check-rb-s3-harness-agnostic-instructions`, `check-p3.5-validate-trace`).

**Gaps (tests not implemented):** None. Gaps in evidence: (1) command line and CI only: nothing in the pipeline consumes exits 1, 3 and 4 until gac-s10c3b; (2) no real GitHub: the tests use temporary local repositories only, and `GITHUB_BASE_REF` handling belongs to gac-s10c3b; (3) no workflow was run.

---

## NFR Status

| NFR | Addressed? | Evidence |
|-----|------------|---------|
| Performance: four short git calls | ✅ | N1 (four short git calls) passes. |
| Security: no network call; nothing printed on any failure | ✅ | T31, N2, T37 and N3 pass. |
| Accessibility | Not applicable | |
| Audit | Not applicable: reading only | |

---

## Metric Signal

| Metric | Baseline available? | First signal measurable | Notes |
|--------|--------------------|-----------------------|-------|
| Metric 2 (the diagram matches what actually runs) | ✅ | After gac-s10c3b releases the report | This story supplies the trusted base branch bytes only |
| Tier 3 metric (no edit takes effect below a platform floor) | ✅ | After gac-s10c3b | A failure to read the base branch is named, never read as a malformed file |

---

## Outcome

**COMPLETE WITH DEVIATIONS**

All 9 acceptance criteria are satisfied against the merged code and the 45 assertions. The deviations are the T36 scope change, the T40 reduction, and evidence limited to the command line and local temporary repositories.

**Follow-up actions:**
1. gac-s10c3b consumes the reader and its exit codes and releases it with this story.
2. Proposal only, not started: a small story to speed up the `check-gac-s10c1b-cli-thresholds` test file (about 87 to 99 seconds alone against the 120 second per-file limit).

---

## DoD Observations

1. The harness did not move the story's `stage` on the `gate-advance` to `definition-of-done` (as with every earlier story); a separate `node bin/skills advance ... stage=definition-of-done` is needed. /improve candidate.
2. The first version of the story test file took 85 seconds alone (154 seconds under load), over the suite runner's 120 second per-file limit, and failed in the full suite as a timeout. Per-file duration should be a standing check in every later build brief. /improve candidate.
