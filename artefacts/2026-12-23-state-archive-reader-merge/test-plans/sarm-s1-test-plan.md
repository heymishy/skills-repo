## Test Plan: Every reader of the pipeline state file sees archived features and stories as well (sarm-s1)

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-23

Tests go in one new plain Node file, `tests/check-sarm-s1-reader-merge.js`, picked up by `npm test` through `scripts/run-all-tests.js`, written failing first. The file builds throwaway repository roots in a temporary folder (an active file and an archive file written by the test) and removes them at the end. It reads no real state file for the loader tests. The guard tests (T10 onwards) read source files live, normalising CRLF to LF, and never freeze a copy of a file other stories edit.

The four existing test files named in the story change only where they look a feature or story up (they call the loader instead of reading the active file alone); every assertion they make stays. They are run before and after the change on today's master files, and in the verification script on the trial branch's state and archive files placed in a scratch copy of the repository.

## AC Coverage

| AC | Test | Expected (failing first because) |
|----|------|----------------------------------|
| AC1 | T1: root with active feature F1 (flat story S1, epic-nested story S2) and an archive file that is malformed JSON; call `findFeature(F1)`, `findStory(S1)`, `findStory(S2)` | all three returned with `archived: false` and no error (fails: module does not exist) |
| AC1 | T2: same, through an injected file reader that counts reads of the archive path | zero reads of the archive file for the three active hits |
| AC1 | T2b: `findStory` by `slug` and by `id` (a story whose id and slug differ) | both find it |
| AC2 | T3: archive holds fully archived F2 with story S3; `findFeature(F2)` and `findStory(S3)` | both returned with `archived: true`; the story's feature is F2 |
| AC2 | T4: old-style partial archive (`completedStories`) for a feature that is also active; `findStory` for an archived story | found, `archived: true`, feature is the merged one containing both active and archived stories |
| AC2 | T5: new-style partial archive (`stories`) for the same shape | same result |
| AC2 | T6: an id in neither file, for both helpers | `null` for both |
| AC3 | T7: byte hash of both files before and after calling all four exports | identical |
| AC3 | T8: mutate the object `loadMerged` returns and the objects the helpers return, then call again | the second call is unaffected |
| AC4 | T9: archive absent; archive empty file; archive invalid JSON; archive with no `features` | no export throws; a miss returns `null`; `loadMerged` equals the active data |
| AC5 | T9b: run `check-kfd1-...`, `check-psh-s1-...`, `check-sri-s1-...`, `check-cat-s6-...` as child processes on today's master files | all pass, exit 0 (they pass today; the point is no regression) |
| AC5 | T9c (in the verification script, not the unit file): the same four with the trial branch's two state files in a scratch copy | all pass; before the change `kfd1`, `psh-s1`, `sri-s1` and `cat-s6` fail there |
| AC5 | T9d: read the source of `kfd1`, `psh-s1` and `sri-s1`; assert each requires the loader and none parses the active file path directly for its lookup | loader used (fails today) |
| AC6 | T9e: root whose archive file holds a story with `dorStatus: signed-off` and whose active file does not; `checkHGates(thatStory, root)` | exit 0, output contains `SKIP` (fails today: falls through to the DoR artefact search and exits 1 with "no DoR artefact found") |
| AC6 | T9f: the same story in the active file | same skip (no regression) |
| AC6 | T9g: `check-gpa-sc03-...` on today's master files; on the trial files in the verification script | passes |
| AC7 | T10: run the guard over the real repository | no unregistered flagged file; the register's `known-pending` entries are exactly the files of sarm-s2 in `reference/reader-inventory.md` (the test asserts the set equals the register, not a hard-coded count) |
| AC7 | T11: temporarily (in a scratch copy of the register held in memory) remove one entry | the guard reports that file by name |
| AC7 | T12: add a register entry for a file that does not exist, and one for a file that no longer reads the active file | each is reported as stale |
| AC8 | T13: scratch folder with a planted `a.js` that reads the active file with `readFileSync` and finds a feature with `.find` by slug, and `b.js` that requires the loader and calls `findFeature` | `a.js` flagged, `b.js` not flagged |
| AC8 | T14: planted file that mentions the file name only in a comment or a message string | not flagged (no read call) |
| AC8 | T14b: planted test file that writes its own state with `writeFileSync` in a temporary folder and reads that | not flagged |
| AC9 | T15: compare `.github/pipeline-state.json`, `.github/pipeline-state-archive.json` and `scripts/archive-completed-features.js` with `git show origin/master:<path>` when run inside a git checkout (skipped with a stated reason outside one); also assert the loader source contains `require('../archive-completed-features')` and does not contain a copy of the `mergeState` body | identical; reuse proven |
| AC10 | T16: assert `scripts/run-all-tests.js` finds `tests/check-sarm-s1-reader-merge.js` by its file-name pattern; timing at the end of the file under 30 seconds | picked up and fast |

Test count: T1, T2, T2b, T3 to T9 (7), T9b to T9g (6, of which T9c is run by hand in the verification script), T10 to T16 (T10, T11, T12, T13, T14, T14b, T15, T16 = 8) giving 24 planned tests of which 23 are automated in the unit chain. Every one of the ten acceptance criteria has at least one test.

## Reader classification the guard encodes (the exact files to change)

The search of the whole repository, with every file classified, is in `reference/reader-inventory.md`: 244 files mention the state file by name (90 non-test, 154 test); 33 are must-change (19 non-test, 14 test); 5 are verify-at-build; 7 depend on an owner decision; 1 already uses the archive; the rest are tolerant, out of scope, one-off or not a lookup.

**Files sarm-s1 changes (exactly the five known readers, with the loader and the guard):**

1. `src/enforcement/governance-package.js` (production; the lookup in `checkHGates`)
2. `tests/check-kfd1-kanban-card-and-detail-page-cx.js`
3. `tests/check-psh-s1-schema.js`
4. `tests/check-sri-s1-story-registration-integrity.js`
5. `tests/check-gpa-sc03-cli-validate-ci.js` (T5 only: the signed-off story choice goes through the loader)

`tests/check-cat-s6-regression-verification.js` is the sixth name but needs no edit: it only runs `check-sri-s1`. New files: `scripts/lib/pipeline-state-loader.js` and `tests/check-sarm-s1-reader-merge.js`.

**Files left to sarm-s2 (27: 18 non-test, 9 test)** are listed with their reasons in the inventory; the guard's register names every one as `known-pending`.

## Coverage gaps

None for sarm-s1's acceptance criteria. The guard is a textual check (a file name and a read call in the same file, with no loader, merge or archive reference), so a reader that builds the file name from pieces or reads through a helper in another file would not be seen. That limit is recorded in `decisions.md` and is why the guard also fails on stale entries and is paired with the owner's full-suite run.

## Test Data Strategy

**Source:** Synthetic, built by the test inside a temporary folder (under the repository, so any path guard that needs the root to contain the file is satisfied) and removed at the end. The trial-branch run in the verification script uses `git show origin/chore/archive-completed-features-2026-12-23:.github/pipeline-state.json` and the matching archive file written into a scratch copy, never into the main checkout. **PCI/sensitivity in scope:** No.

## NFR Tests

- Security: T7 asserts nothing is written; the loader takes a root and joins two fixed relative paths, which T1 to T9 exercise; no test passes a path from outside the root.
- Performance: the file is timed at its end and must finish in under 30 seconds (expected under 5). A lookup that hits the active file does not read the archive (T2).
- Compatibility: T9b and T9f show no change on today's master.

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| T9c, the trial-branch run, is a manual step | It needs the trial branch's 1.8 MB files placed in a scratch copy | It is scenario 4 of the verification script, run by the person who builds, and again by the owner on the full suite |
| The guard cannot see an indirect reader | A textual scan | Stale-entry check; sarm-s2 and the owner's full-suite run |
| The guard register is hand-maintained | It is the point: each new reader needs a stated class | The failure message names the file and the classes allowed |
