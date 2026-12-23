# Implementation plan: sarm-s2b (state-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks)

**Story:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md
**Test plan:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2b-test-plan.md
**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2b-dor-contract.md
**Branch:** feature/sarm-s2b (worktree .worktrees/sarm-s2b, from master at 9fab828fc)

## Constraints found while reading the code (before any edit)

- `governance/check-list.json` cites line numbers in `src/enforcement/cli-gate-advance.js` (99, 140, 157, 205, 210, 216, 221) and in `scripts/validate-trace.sh` (366, 404, 444, 491, 515, 539, 574 to 579). Every edit to those two files therefore keeps the cited lines where they are: new code goes on existing lines, at the end of the file, or is paid for by condensing comment lines in the same file. `tests/check-gac-s1-check-list.js` is re-run at the end.
- `scripts/validate-trace.sh` is a shell script with an embedded Python program; the track map is built at about line 141 and the discovery exemption list at about line 201.
- `scripts/review-server.js` and the integrity script resolve their repository root from their own location, so the tests copy them into a temporary tree.
- `bin/skills advance` resolves the repository from its own location; the test copies `bin/` and `src/` into a temporary tree and runs it there, never against the real state file.
- The guard test (`tests/check-sarm-s1-reader-merge.js`) exempts any file that names the archive file, so once a file handles archived features it leaves the register instead of being listed as `tolerant` (the same rule as Decision 13c). This includes the integrity script, which now names the archive file.

## Tasks

1. Write the failing tests in `tests/check-sarm-s2b-reader-merge.js` (T1 to T20 plus T16b of the test plan). Commit red with the failing count.
2. `src/enforcement/cli-advance.js`: add and export `archivedRefusal(repoRoot, featureSlug, storyId)` built on `findFeature` of `src/enforcement/state-archive-lookup.js`, and call it in `advance()` after the state is read and before anything is applied. The check reads the archive file only when the feature is missing from the active file, or when the story is missing from an active feature. `applyAdvance` (pure, in memory) is unchanged.
3. `src/enforcement/cli-gate-advance.js`: refuse before the gate runs (in the sequencing check, on its existing line), using the same helper; `advance()` refuses as well for the later writes.
4. `src/enforcement/cli-init.js`: duplicate-slug check also consults `findFeature`; exit 2, nothing written.
5. `src/web-ui/adapters/pipeline-state-writer.js`: refuse before the feature-level write, so no feature is created and no story is added.
6. `scripts/review-server.js`: `POST /advance` answers 409 with the same message for an archived feature, written nothing.
7. `scripts/check-pipeline-state-integrity.js`: validate the archive file once (parse, `features` is an array, every entry has a slug, entries that are not partial archives pass the script's own feature check, a slug in both files that is not a partial archive is damage); no per-story recheck. No rule of the script resolves a story by id across features (confirmed by reading: the integration section only loops over features and over each feature's own stories).
8. `scripts/validate-trace.sh` and `scripts/validate-trace.ps1`: the track map (and the discovery exemption list in the shell script) is built from the active file plus the features that are only in the archive file.
9. Register edit in `tests/check-sarm-s1-reader-merge.js` and the inventory column (7 rows re-marked `sarm-s2b (built)`); the guard's row-count floor is derived from the register (Decision 15).
10. Run the targeted tests and `node scripts/check-pipeline-state-integrity.js`; write the results below.

## Results

(filled in at the end of the build)

## Deviations

(filled in at the end of the build)
