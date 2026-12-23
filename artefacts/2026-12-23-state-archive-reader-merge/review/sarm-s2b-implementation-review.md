# Implementation review: sarm-s2b state-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks

**Branch reviewed:** feature/sarm-s2b (builder commits e90f78609 red, d46a9e6d1 and 8b0de35c1 green, on master at 9fab828fc). **Review branch:** review/sarm-s2b (reviewer additions only: tests R1 to R9 in `tests/check-sarm-s2b-reader-merge.js` and this file). **Verdict:** PASS WITH FINDINGS. No HIGH finding. One MEDIUM finding (test weaknesses, fixed on the review branch), one MEDIUM finding that needs an owner decision (two tests of the sarm-s2a and sarm-s2b files compare files with origin/master and will fail on sarm-s2c), four LOW. The reviewer is an independent agent from the builder, working from the diff, the artefacts and real runs. The full suite and CI were not run.

## Findings

**M1 (MEDIUM, fixed on the review branch): several of the builder's assertions could not fail.** Found by mutation (table below). First run against the builder's 21 tests: 14 of 42 mutations survived (11 on Linux, three more only because PowerShell was absent there; see the table). The refusal of a story archived under its slug only (M06), in the flat `stories` list of a partial archive entry (M07), the case of a story id archived under a different feature wrongly refused (M08), an unreadable archive turning an active command into an error (M09), the integrity script's per-feature check of archived entries (M27), the "checked once" report (M31), the rule that an active feature's track beats a partial archive entry for the same slug in the shell script (M33) and in the PowerShell script (M38), and the PowerShell default track for an archived feature with no track (M39) were not pinned. One was a real defect in coverage of behaviour that matters (M18): `pipeline-state-writer.js` refuses an archived story before its feature-level write, but the builder's T7 sent only story-level fields, so a refusal that came only from `advance()` (after the writer had already rewritten the state file with feature-level fields such as `stage` and `health`) passed. Tests R1 to R9 now cover each; all of those mutations are killed (table).

**M2 (MEDIUM, owner decision): two tests compare files with origin/master, the kind of stale-scope test the owner's standing rule forbids.** `tests/check-sarm-s2a-reader-merge.js` T20 (edited by two lines here) asserts that every register entry not in a fixed allowed list is identical to the register on `origin/master`, and removes or changes nothing else. It is exactly the stale-scope shape: the allowed list names the files moved by sarm-s2a and now sarm-s2b, so sarm-s2c (which empties `known-pending` and edits the register again) will fail it, and the next story after that will fail it again; after the merge of this story the master it compares against already contains the change, so it then guards nothing. The builder fixed it by growing the list (Decision 16), which defers the failure to sarm-s2c. The same shape is in this story's own T18 (register against master, same eight allowed files) and T19 (five files against master; sarm-s2c's contract also lists them as not to be edited, so T19 holds until a later story needs to edit the loader, and is then stale). Proposed fix, not applied here because it changes the meaning of an acceptance criterion (AC6) and of a test outside this story's contract: keep the invariant that matters and drop the diff. For T20 and T18, assert directly that the eight files are not in the register and that every remaining entry has a valid class (the guard's own T10 already checks stale and unregistered entries both ways). For T19 and AC6, replace the comparison with master by a check that the commands and scripts of this story never write the five files (hash tests exist already: T1 to T8 compare both state files byte for byte), and let the pull request diff show that the five files are untouched. If the owner prefers a recorded snapshot, record the register as a literal list in the test and expect to edit it in sarm-s2c; that is still a stale-scope test.

**L1 (LOW): `scripts/validate-trace.sh` `discovery_approved` now also checks archived features.** Its feature list is built from the merged view as well (the builder changed both `for` loops). So an archived feature whose `discovery.md` still reads Draft would now fail the check, where today it is not in the list. On the real archive branch (325 archived features) it passes in both scripts, and the full `--ci` run changes from 233 hard failures to 0 (below), so there is no effect today. The story speaks of the track map and the discovery exemption only. Survived mutation M36 (list from the active file only) for that reason: no acceptance criterion pins it. Acceptable; if the owner wants archived features exempt from the approval check, the second loop should keep the active file only. Stated here so the choice is explicit.

**L2 (LOW): the row-count floor of the guard (Decision 15) can reach zero.** `known.size` is the number of `known-pending` register entries plus the unscanned pending list, so once sarm-s2c empties both lists the floor is 0. That is correct (nothing is pending) and the guard's real protection is the other direction in the same test (every inventory row marked `sarm-s2` must be in the register, and every registered file must exist), which a mutation of the floor to 0 leaves intact. Mutation M40 (floor 0) therefore survives: classified by design. It is not a floor that silently hides a missing row: removing a row from the inventory lowers `pending.length` and the register still names the file, so the comparison `pending.length >= known.size` fails; verified by reading the code.

**L3 (LOW): the refusal message for a story archived under an active feature says "feature X is archived".** The same wording as for a whole archived feature, as the story and Decision 8 require; the feature is only partly archived. Accepted as specified; a clearer second sentence would help the operator.

**L4 (LOW): `cli-init.js` swallows an archive lookup error (`catch`), an unreachable branch.** Mutation M16 (rethrow) survives because `findFeature` never throws on an unreadable archive (it returns no match). Equivalent. A broken archive file therefore lets `init` create a feature whose slug might be archived; the integrity script is what reports a broken archive (AC4). Accepted.

**L5 (LOW, accepted): conditions the builder disclosed.** `check-pcr-s1-test-runner.js` N1 is a timing check and varies with machine load (not related). The new test took 36 s on this Windows machine on a cold run (Defender scanning the temporary tree) and 2 to 3 s on Linux; AC7 asks for under 30 seconds on its own. Same wording issue as sarm-s2a L1; the hang guard is 60 s. Also the `.ps1` and `.sh` trace parts of the test skip with a stated reason where PowerShell or a usable Python is absent (on this Windows machine the shell tests T9, T10, T11, R8 skip because no Python can run from bash; on Linux the PowerShell tests skip). Each half ran on a machine that has it (below).

## Checks against the review brief

1. **Acceptance criteria and tests.** AC1 to AC7 each have tests that fail when the behaviour is removed, once R1 to R9 are counted (mutation table). AC4's last sentence: the integrity script has no cross-story rule (integration section loops over features and each feature's own stories); T16b scans for it and I read the script to confirm.
2. **Refusals.** Ran the real `node bin/skills` against a scratch copy of the archive branch's two state files (325 archived features, 6 partly archived): `advance` on an archived feature exits 8 with the exact message; `init` on its slug exits 2; `gate-advance` on an archived feature and on a story archived under a still-active feature exit 8; `advance` on a story archived under an active feature exits 8 and adds no copy (the active file's hash is unchanged, the archive's hash is unchanged); `advance` on an active story still exits 0 and writes; `init` of a new slug still creates the feature. `advance` on an unknown story id under a partly archived feature still creates it, as before. Refusal order: `gateAdvance` refuses inside its existing sequencing check before validation or any write, `advance()` refuses again before `applyAdvance`; the web writer refuses before its feature-level write (see M1); the review server answers 409 for an archived feature and writes nothing; it changes a feature stage only, never a story, so no story case exists there. None of them can un-archive: the archive file is only ever opened for reading (T1 to T8 compare both files byte for byte).
3. **Integrity script.** Run on the real archive branch files in a scratch folder: exit 0, "325 feature(s) checked once", 288 stories checked, 0 fail; with the archive file removed, same exit 0 and no archive line. Each damage kind exits 1 and names `.github/pipeline-state-archive.json` (T14, R6). Self-tests (A, A2, A3, A4) are part of the script's own 172. No other rule needs archived stories.
4. **Trace validation.** On real Linux (WSL, Ubuntu 22.04) on a clone of the archive branch: the old script gives 233 hard failures for `discovery_exists` and the new one passes; `discovery_approved` passes in both; the full `--ci` run changes from exit 1 to exit 0; time unchanged (0.85 s against 0.77 s for `discovery_exists`, about 1.9 s for the full run). There is no per-story loop: the archive file is parsed once and merged into a list before the existing loops. On a Windows scratch fixture built from the archive branch state files and one empty folder per artefact folder (so every standard-track folder lacks a discovery file), the PowerShell script gives 86 hard failures where master gives 325, and the shell script on the same fixture gives 86: parity. An archived standard-track folder with no discovery file still fails in both (T10, T12).
5. **`src/` and `scripts/`.** No edited `src/` module requires `scripts/` (the three existing requires of `scripts/` under `src/modules/` and `src/pep-s2-patch-programme-and-workflow/` are older and not in this diff). The edited commands only require `state-archive-lookup` and each other. The tests copy `src/` without `scripts/` into a tree for the commands and the web writer (T1 to T7), and they load and run there.
6. **Guard register.** Seven files left, the integrity script left the register as well (the guard exempts any file that names the archive file; the builder deviated from AC5's wording "reason updated" for that reason and recorded it). See L2 for the derived floor. `tests/check-sarm-s1-reader-merge.js` passes 35.
7. **Out-of-contract edits.** The two-line edit to the sarm-s2a T20: see M2. The CHANGELOG entry: required, since `.github/scripts/check-changelog-readme.js` blocks a commit that stages a `scripts/*.sh` or `*.ps1` file without a CHANGELOG change, and this story edits both.
8. **Governed line numbers.** `tests/check-gac-s1-check-list.js` passes 56 on Linux and Windows. The condensed comment blocks in the embedded Python of `validate-trace.sh` are comments only (diffed: no statement changed outside the added merge block and the two loop sources).
9. **Public wording.** The added lines contain none of the weakness words in a weakness sense, no operating system login name and no home path (searched).
10. **The builder's `branch-complete/sarm-s2b-record.json`.** Says `prUrl: "not opened"`, `verifyStatus: "passed"`. It was accurate at the time, but the orchestrator normally writes this record after the pull request exists (the two earlier records name a pull request). Not removed; the orchestrator should overwrite it with the real pull request URL or drop it from the branch.

## Linux and Windows

On WSL (Ubuntu 22.04, clone of the branch merged with master, which was already up to date): `tests/check-sarm-s2b-reader-merge.js` 30 passed (21 builder, 9 reviewer; two ps1 parts skipped, no PowerShell there), `check-sarm-s1-reader-merge.js` 35, `check-sarm-s2a-reader-merge.js` 30, `check-gac-s1-check-list.js` 56, `check-gate-list.js` OK. On Windows: `check-sarm-s2b-reader-merge.js` 30 passed (shell parts skipped: no usable Python; PowerShell parts ran).

## Mutation table

Harness: `mut.js` in the session scratch folder. Each mutation edits one governed file, runs the new test file, restores the file. 42 mutations: the shell and guard mutations ran on Linux, the PowerShell mutations on Windows. First run against the builder's 21 tests: 28 killed, 14 survived (M06, M07, M08, M09, M16, M18, M27, M31, M33, M36, M37, M38, M39, M40; M37 survived on Linux only because PowerShell was absent there and is killed on Windows by T12). After R1 to R9: 39 killed, 3 survive, classified below.

| Id | Mutation | Killed by (first run) | After R1 to R9 |
|---|---|---|---|
| M01 | advance refusal skipped | T1, T2, T6 | killed |
| M02 | advance refusal exit 8 changed to 1 | T1, T2, T6 | killed |
| M03 | archived feature not refused | T1, T3, T6, T7 | killed |
| M04 | archived story under active feature not refused | T2, T7 | killed |
| M05 | story-missing test always true | T5 | killed |
| M06 | archived story matched by id only | survived | killed by R1 |
| M07 | archived flat stories ignored | survived | killed by R2 |
| M08 | archived story under any feature matches | survived | killed by R3 |
| M09 | unreadable archive propagates | survived | killed by R4 |
| M10 | refusal message changed | T1, T2, T3, T6, T7 | killed |
| M11 | `archivedRefusal` not exported | T3, T5, T7 | killed |
| M12 | gate sequencing refusal dropped | T3 | killed |
| M13 | gate refusal exit 8 changed to 1 | T3 | killed |
| M14 | init refusal dropped | T4, T6 | killed |
| M15 | init refusal exit 2 changed to 1 | T4, T6 | killed |
| M16 | init lookup error rethrown | survived | survives: equivalent (`findFeature` never throws; L4) |
| M17 | writer refusal dropped | T7 | killed |
| M18 | writer refusal ignores the story id | survived | killed by R5 |
| M19 | review server refusal dropped | T8 | killed |
| M20 | review server 409 changed to 500 | T8 | killed |
| M21 | review server 409 changed to 200 | T8 | killed |
| M22 | invalid JSON archive not reported | T14 | killed |
| M23 | features-not-array check removed | T13 to T16 (the script's own self-test aborts) | killed |
| M24 | entry-without-slug check removed | T13 to T16 (self-test) | killed |
| M25 | both-files-not-partial check removed | T13 to T16 (self-test) | killed |
| M26 | partial archive always fails | T13 to T16 | killed |
| M27 | archived entries not feature-checked | survived | killed by R6 |
| M28 | archive file label dropped from messages | T14 | killed |
| M29 | archive file never read | T13, T14 | killed |
| M30 | active slugs ignored | T13, T14, T16 | killed |
| M31 | "checked once" line removed | survived | killed by R7 |
| M32 | shell: archive not merged | T9 | killed |
| M33 | shell: archive entry overrides the active track | survived | killed by R8 |
| M34 | shell: wrong archive file name | T9 | killed |
| M35 | shell: track map from the active file only | T9 | killed |
| M36 | shell: `discovery_approved` list from the active file only | survived | survives: by design, not an acceptance criterion (L1) |
| M37 | PowerShell: archive not read | killed on Windows by T12 | killed |
| M38 | PowerShell: archive entry overrides the active track | survived | killed by R9 |
| M39 | PowerShell: archived default track short | survived | killed by R9 |
| M40 | guard floor set to 0 | survived | survives: by design (L2) |
| M41 | advance() refusal removed (gate's own stays) | T1, T2, T6 | killed |
| M42 | writer refusal moved after the feature creation | T7 | killed |

Equivalent: 1 (M16). By design: 2 (M36, M40). Real gaps: 10 (M06, M07, M08, M09, M18, M27, M31, M33, M38, M39), all closed.

## What I did not run

The full suite (`npm test`), CI, and the PowerShell trace script on Linux (no PowerShell there). The shell trace tests T9 to T11 and R8 did not run on this Windows machine (no usable Python); they ran on Linux. No real-state `advance` was run against the repository's own state file; the command checks used a scratch copy of the archive branch state files. The archive branch was not checked out into the main checkout; its two state files were read with `git show`.

## Contract additions

None. The reviewer additions are tests in the contract's own new test file.
