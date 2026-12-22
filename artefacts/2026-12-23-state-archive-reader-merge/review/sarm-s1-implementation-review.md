# Implementation review: sarm-s1 a shared loader so every reader of the pipeline state file also sees archived features and stories

**Branch:** feature/sarm-s1 (builder commits f5903b73c red and 23b06c504 green; reviewer additions in the commit that carries this record, and the commit before it that adds tests R1 to R7). **Verdict:** FAIL until finding H1 is fixed; otherwise PASS WITH FINDINGS. One HIGH finding (a neighbouring test the change breaks), one MEDIUM, three LOW. The reviewer is an independent agent from the builder, working from the diff, the artefacts and runs of the code; CI and the full suite were not run.

## Findings

**H1 (HIGH): `tests/check-gac-s10c3b-ci-report.js` fails with the change and passes on master.** Five tests fail (T46, T49, T50, T51 and T63). Reproduced by restoring master's `src/enforcement/governance-package.js` over the branch: the file then passes. Cause: that test builds a temporary repository holding only copies of `bin`, `src/enforcement` and `governance`, then runs the real `bin/skills validate --ci` there. `governance-package.js` now requires `../../scripts/lib/pipeline-state-loader`, which does not exist in that layout; the `try`/`catch (_)` around the lookup swallows the failure, so a signed-off story is no longer skipped and the output loses its `SKIP` line. This is a real consequence beyond the test: `src/enforcement` is the shared governance package (ADR-013) and nothing else in `src/enforcement` or `bin/skills` requires from `scripts/`; any consumer that copies `src/enforcement` alone loses the signed-off skip silently. The story named neighbours to run (`check-gac-s22`, `check-gac-s17a`, `check-gasb-s1`, `check-gac-s1-check-list`) but the builder's search for tests that read `governance-package.js` missed this file because it reaches the package only through the real `bin/skills`. Recommended fix (owner choice): either make the dependency fail loudly instead of silently (do not swallow a missing loader) and add `scripts/lib` and `scripts/archive-completed-features.js` to that test's temporary-repository copy list (a one-line edit to a test the contract does not list, so the contract needs one more row), or keep the lookup inside `src/enforcement` so the package stays self-contained. Not fixed by the reviewer: it changes scope.

**M1 (MEDIUM): a valid-JSON archive with a null entry makes the loader throw.** `{"features":[null]}` makes `mergeState` raise `Cannot read properties of null` inside `findFeature`, `findStory` and `loadMerged`. AC4 says an archive that is absent, empty or not valid JSON never throws; this input is valid JSON of the wrong shape, so it is outside the letter of AC4 but inside its intent ("a bad archive is a miss"). A non-list `features`, a string, a number, `[]` and `null` are all handled (test R4). Suggested fix: wrap the `mergeState` call in the same `try`/`catch` as the read. The reviewer did not add a failing test for this; the finding is recorded for the owner.

**L1 (LOW): the guard cannot see a few reader shapes.** Planted in a scratch folder (script `sarm-s1-plant.js`): flagged are a `path.join(__dirname, ...)` read, a relative `../.github/...` read, a read through a variable name, `require` of the json, `process.cwd()`, `fs.promises.readFile`, and a file that builds a temporary file but also reads the real one. Not flagged: a state file name split across string pieces (`'pipeline'+'-state.json'`), a function that receives the state as a parameter, a file whose only lookup is a comment mentioning `pipeline-state-loader` or `mergeState` (a comment exempts the whole file), a `.mjs` or `.ts` reader, and extensionless files (the `bin` directory holds only `bin/skills`, which has no `.js` extension and does not name the state file, so scanning `bin` is currently a no-op). The builder's stated limit (a file that only writes a temporary fixture is ignored unless it also points at the real state through `__dirname`, `ROOT` or `../`) holds. Judgement: acceptable for AC7 and AC8 as worded ("reads the active file alone to find a feature by slug", planted-file proof), which describe a textual guard; the comment-exemption weakness is the one worth a later tightening (strip comments before the exemption check). Not a blocker.

**L2 (LOW): `SARM_S1_SKIP_CHILD_RUNS`.** Unset by default, set nowhere in the repository (searched `.github`, `scripts`, `package.json`), and the test sets it only for its own children. If a CI job set it, T9b and T9g would pass without running the reader tests and print nothing about skipping. Suggest printing a visible skip line when it is set. Accepted as is.

**L3 (LOW): behaviour differences in the converted lookups.** `checkHGates` used to keep scanning later features when the first match was not signed off; it now uses the first match only (the same first-match rule `findStory` applies everywhere, so a duplicate story id across features behaves differently from before). The converted `psh-s1` helper matched `slug` only; `findStory` matches `id` or `slug`. Neither changes a result on today's data. The optional `{ readFile }` last argument is a test seam taken only from code callers (no caller passes user data into it, and `governance-package.js` passes none); judged safe. Cold-cache note: the new test file took 23 s once on the trial layout (first read of the 2 MB archive) and 3.4 to 3.9 s on every other run; the AC10 limit of 30 s holds but with less margin on a cold disk.

## Spec and quality

- Diff scope against the DoR contract: the loader, the guard test, `src/enforcement/governance-package.js`, the four tests (`kfd1`, `psh-s1`, `sri-s1`, `gpa-sc03`) and the plan, nothing else. `git diff origin/master` shows no change to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json` or `scripts/archive-completed-features.js` (AC9). `check-cat-s6` is untouched.
- No assertion removed or weakened in the four edited tests: each diff replaces only the lookup line (`kfd1` and `sri-s1` read through `loadMerged`; `sri-s1` leaves `REAL_STATE_PATH` declared and unused, harmless; `psh-s1` `getStory` goes through `findStory`; `gpa-sc03` T5 reads `loadMerged`).
- Loader: read-only (no write call; mutation L08 killed twice), reads the archive only on a miss (mutations L01, L02 killed by T2, with reads counted through the `readFile` seam), a missing, empty or invalid archive is a miss and no archive text appears in any error (probe with the text `SECRET-TEXT {{`: no throw, no message), `mergeState` is required and not copied (T15, mutation L09 killed), both partial-archive shapes and epic-nested stories are found with `archived: true` and a merged feature, prototype-key slugs (`__proto__`, `constructor`, `toString`) are exact matches only and nothing global gains a key (added R2), a slug in both files resolves to the active feature and a story id in both to the active story (added R5). A feature present in both files with a partial archive is returned by `findFeature` as the active object, without the archived stories (a design limit of "read the archive on a miss only"; `findStory` and `loadMerged` do see them).
- Acceptance criteria to tests: AC1 T1 and T2; AC2 T3 to T6; AC3 T7 and T8; AC4 T9 (and R4); AC5 T9b, T9d plus the trial run below; AC6 T9e to T9g plus the trial run; AC7 T10 to T12; AC8 T13, T14, T14b (and R6); AC9 byte comparison done here by `git diff` against `origin/master` (T15 asserts only that `mergeState` is still exported, a weaker form than the AC's byte comparison, accepted because the diff check is also in the verification script); AC10 T16 and the timings below.
- No test compares a file with `origin/master`; the only wall-clock assertion is the 60 s hang guard (T16b); the guard reads files live and CRLF-normalised.
- Trial layout (a scratch worktree of `origin/chore/archive-completed-features-2026-12-23` at 1efc45514, with the branch's changed files copied over, removed afterwards): `kfd1`, `psh-s1`, `sri-s1`, `cat-s6`, `gpa-sc03` and `check-sarm-s1-reader-merge.js` all pass, and `node bin/skills validate --story gpa-sc-01-trace-contract --ci` exits 0 with the `SKIP` line (the story sits in the archive file). On today's master layout all five target tests pass too.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Time |
|---|---|
| `tests/check-sarm-s1-reader-merge.js` (25 tests builder; 32 with additions) | 3.4 to 3.9 (23 on a cold first run on the trial layout) |
| `kfd1`, `psh-s1`, `sri-s1`, `cat-s6`, `gpa-sc03` | 0 to 1 each |
| `check-gac-s22`, `check-gac-s1-check-list`, `check-gac-s18e`, `check-gac-s10c3b` | 2, 4, 7, 6 |
| `check-cdg5-trace-emission`, `check-gpa-sc02`, `check-p4-enf-package`, `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js` | 0 to 1 each |

Neighbours that pass: `check-gac-s22`, `check-gac-s17a`, `check-gasb-s1`, `check-gac-s1-check-list`, `check-cdg5`, `check-gac-s18e`, `check-gpa-sc02`, `check-p4-enf-package`, `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js`. Fails: `check-gac-s10c3b-ci-report` (H1).

## Mutations (file restored with `git checkout -- <file>` after each and `git status --short` checked; each run is `tests/check-sarm-s1-reader-merge.js`; harness `sarm-s1-mut.js` in the session scratch folder)

64 mutations ran (33 loader, 6 governance-package, 25 guard). First run: 40 killed, 24 survived. After tests R1 to R7: 9 of the survivors were killed; 15 remain, all equivalent mutants or assertions that cannot fail without a failing neighbour.

| Id | Mutation | Result | Killed by |
|---|---|---|---|
| L01, L02 | archive read on every findFeature or findStory | killed | T2 |
| L03 to L05 | archive never read, or skipped in findStory or findFeature | killed | T2 to T5, T8, T9e |
| L06 | malformed archive throws | killed | T9 |
| L07, L32 | archive shape unchecked | survived; killed by added R4 | R4 |
| L08 | write call added | killed | T7, T15 (the mutation also dirtied the worktree copy of the state file; restored by hand) |
| L09, L10, L13 | mergeState copied, arguments swapped, raw archive searched | killed | T4, T5, T15 |
| L11, L30, L31, L33 | deep copies removed | equivalent: every call parses the files afresh, so a returned object is never shared | none possible |
| L12 | findStory searches active only after merge | killed | T3 to T5, T9e |
| L14, L15 | epic-nested or flat stories ignored | killed | T1, T2b, T3 to T5 |
| L16, L17 | story match by id only or slug only | killed | T2b, T9b |
| L18 | feature match by slug only | survived; killed by added R1 | R1 |
| L19 | feature match by id only | killed | T1 |
| L20 | feature match loosened with an `in` test (prototype names) | survived; killed by added R1, R2 | R1, R2 |
| L21 to L24, L28, L29 | archived flag wrong in each place | killed | T1, T3 to T5, T9 |
| L25 | readFile seam ignored | killed | T2 |
| L26 | loadMerged ignores the archive | survived; killed by added R3 | R3 |
| L27 | loadActive reads the archive path | killed | T1 and others |
| G01 | governance-package back to active-only lookup | killed | T9e, T9g |
| G02 to G06 | condition inverted, feature field read, exit 1, fixed slug, archived never skipped | killed | T9e to T9g |
| T01 | guard read-call pattern narrowed to readFileSync | survived; killed by added R6 | R6 |
| T02 to T05 | lookup pattern narrowed, register checks removed, stale-missing-only | killed | T10 to T13 |
| T06 | stale check reduced to missing file | equivalent (a missing file is also not flagged) | none possible |
| T07, T08 | bad class or empty reason not reported | survived; killed by added R7 | R7 |
| T09 to T12 | exemption widened or removed, own-fixture rule dropped or always on | killed | T10, T11, T13 |
| T13, T15, T16 | scan folder tests, `.github/scripts` or `src` removed | killed | T10, T11 |
| T14 | scan folder `bin` removed | survived: `bin` holds only the extensionless `bin/skills`, so it scans nothing (see L1) | none possible |
| T17 | CRLF normalisation removed | equivalent (JavaScript treats the carriage return as a line end in a multi-line pattern) | none possible |
| T18 | name filter removed | killed | T10 |
| T19, T20 | inventory cross-check and unscanned-file existence check removed | survived: the checks sit inside T10 and no second test supplies a missing inventory row; accepted | see note |
| T21 | `.mjs` and `.ts` files scanned | survived: no such reader exists today; a deliberate limit (L1) | none |
| T22 to T25 | loader no-write regex, child exit status, loader-use check, hang guard removed | survived: these are the assertions themselves; each is exercised by another mutation (L08, L16, T9d content) or cannot fail by design | none |

## Added tests (committed)

R1 feature found by id, in either file, exact match only; R2 prototype-named slugs; R3 `loadMerged` with an archive (archived features and partial-archive stories); R4 an archive whose `features` is not a list never throws; R5 precedence when a slug or story id is in both files; R6 guard flags planted `require`, `readFile` and CRLF-with-temporary-file readers; R7 register class and reason check. The file now has 32 tests and passes on master's layout and on the trial layout.

## Could not be run

CI (the GitHub workflows), the full suite (`npm test` and `scripts/run-all-tests.js` make real commits and pull), and the full suite on the archive trial branch. Verification scenarios that need a network or the pull request were not run.

## Addendum: fix round (2026-12-23)

The FAIL verdict was for H1 (the signed-off skip lost in a layout without the scripts folder, failing T46, T49, T50, T51 and T63 of `tests/check-gac-s10c3b-ci-report.js`). It is fixed: `src/enforcement/governance-package.js` now uses the self-contained `src/enforcement/state-archive-lookup.js` (decisions.md, Decision 5; options weighed: keep the scripts require and widen another test's copy list, or a self-contained module; the second was chosen). M1 (an archive holding a null entry made `mergeState` throw) is fixed in the loader: a throwing merge is a miss and no file text is reported. L2 is fixed: each skipped child run prints a SKIPPED line. L1 and L3 stay as accepted findings, unchanged. New tests: M1, H1 (run from a copy of `src/enforcement` with no scripts folder) and H1b (parity with the loader on every archive shape); the sarm test file now has 35 tests, all passing alone (about 3.5 s; 28 s on a cold trial layout).

Results alone after the fix: check-sarm-s1-reader-merge 35 passed; check-gac-s10c3b 78 passed (5 s); kfd1, psh-s1, sri-s1, cat-s6, gpa-sc03, gac-s22, gac-s17a, gasb-s1, gac-s1-check-list, p4-enf-package, gpa-sc02, cdg5, gac-s18e, `scripts/check-gate-list.js` and `scripts/check-pipeline-state-integrity.js` all exit 0. The five target tests and the sarm test also pass on the trial layout (a scratch worktree of the archive branch with the changed files overlaid, since removed). The fix is by the same AI session as the build, so the verdict stays subject to a re-review through the owner's process; the contract addition is open to the owner's review at the pull request.
