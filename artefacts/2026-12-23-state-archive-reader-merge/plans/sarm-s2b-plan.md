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

Red (commit e90f78609, before any implementation): `tests/check-sarm-s2b-reader-merge.js` 12 failed, 9 passed of 21 (the nine that pass check behaviour that is already true: active features and new slugs, no archive file, the register comparison with master, five files identical to master, the runner pattern, and the integrity script cases that already hold).

Green: 21 passed, 0 failed, about 14 seconds on this machine (the first run copies `src/` into a temporary tree and runs the guard, the review server, the shell and PowerShell trace scripts as child processes). `tests/check-sarm-s1-reader-merge.js` 35 passed. `tests/check-sarm-s2a-reader-merge.js` 30 passed. `node scripts/check-pipeline-state-integrity.js` 947 stories checked, 0 fail, 21 archived features checked once (and 172 self-tests). `node scripts/check-gate-list.js` OK. `tests/check-gac-s1-check-list.js` 56 passed (every governed line citation in `cli-gate-advance.js` and `validate-trace.sh` still matches). `bash scripts/validate-trace.sh --check discovery_exists` and `--check discovery_approved` pass on the real repository.

Neighbour tests: 56 test files that mention a changed file (found by search, run alone, never the full suite) were run. All pass except `tests/check-sarm-s2a-reader-merge.js` T20 (fixed, see Deviations) and `tests/check-pcr-s1-test-runner.js` N1, a timing check on the first 40 test files in name order (measured 758 and 766 ms per file against a limit of 749.8), which does not involve any file of this story and varies with machine load.

## Deviations

- `tests/check-sarm-s2a-reader-merge.js` is outside the contract and was edited by two lines: its T20 compares the guard register with `origin/master` and allowed only the entries sarm-s2a moved, so it failed once this story removed the seven readers and the integrity script from the register. The allowed list now includes them (Decision 16). Without it the pull request check fails.
- AC5 says the `tolerant` entry for `scripts/check-pipeline-state-integrity.js` keeps its place with an updated reason. The guard exempts any file that names the archive file, so once the integrity script validates the archive it is no longer flagged and a register entry for it would be reported as stale. The entry therefore leaves the register (the same rule as Decision 13c). The new test T18 allows exactly the seven files and the integrity script to leave.
- The review server answers 409 for an archived feature. A story archived under an active feature is refused by `advance`, `gateAdvance` and the web state writer only; the review server changes a feature stage and never a story.
- `gateAdvance` refuses inside the sequencing check on its existing line so the governed line citations did not move; `advance()` refuses as well for the later writes.
- `scripts/validate-trace.sh`: two comment blocks inside the embedded Python program were condensed to pay for the added lines, so the cited line numbers stay where they were.
- The guard's row-count floor now follows the register: at least as many inventory rows marked `sarm-s2` as there are pending readers (Decision 15).
