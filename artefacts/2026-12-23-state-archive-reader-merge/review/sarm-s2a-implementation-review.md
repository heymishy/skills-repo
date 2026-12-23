# Implementation review: sarm-s2a web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them

**Branch reviewed:** feature/sarm-s2a (builder commits dd87fb4dc red, d1c2e0e20 and 868421264 green, on master at dc3a3d5d9). **Review branch:** review/sarm-s2a (reviewer additions only: three neighbour tests, tests R1 to R8, the contract row and Decision 14). **Verdict:** PASS WITH FINDINGS. No HIGH finding. Two MEDIUM findings (one needs an owner decision on the wording of Acceptance Criterion 1 (AC1), one is a set of test weaknesses that this review fixed), five LOW. The reviewer is an independent agent from the builder, working from the diff, the artefacts and runs of the code. CI and the full suite were not run.

## Findings

**M1 (MEDIUM, owner decision): AC1 says a feature that is in both files comes back "as the merged feature"; the code returns the active copy without the archived stories.** `findFeature` returns an active hit as it is and never reads the archive file for it (the same rule as the scripts loader, and the rule the test plan's T2 requires: zero archive reads for an active hit, tested on `FP`). The test plan's T3 says "the merged feature (active and archived stories both present)" but the test only asserts the slug, so the two statements in the plan contradict each other and the test follows the weaker one. Consequence: for a feature that is partly archived, the trace page, the story structure and the playback page list only the active stories. That is the same as on master before this change, so it is not a regression, and a story that sits in the archive half of a partly archived feature is still found by id or slug through `findStory` (the approval lookup and the outer-loop names use `findStory`, and tests T11 and T12 cover `FP-2`). The two partial-archive branches of `mergeArchive` cannot be reached through `findFeature` (a slug present in the active file returns before the merge), so mutations M09 and M10 survive or are killed only by the sarm-s1 guard's parity check; they are kept for parity with the loader. Proposed resolution: amend the wording of AC1 to "F3 is returned as the active copy (the archive file is not read); archived stories of a partly archived feature are found by story lookup", or, if pages must list the archived stories of a partly archived feature, make `findFeature` read the archive when the active hit has no complete story list (a cost the owner has so far declined, question 1). Not fixed here because it is a behaviour and wording choice.

**M2 (MEDIUM, fixed on the review branch): several of the builder's assertions could not fail.** Found by mutation (table below). T12 (`_storyNames`) asserted only that the given id is in the result, and the function always puts the given id first, so removing the whole archive lookup survived (M38). T14 asserted that `JSON.stringify(state)` has no `findFeature`, which is true even when the property is enumerable because JSON drops functions (M41). Nothing tested that the readers match by slug only (M20, M22, M24, M28: the id of a feature must not open a page), the stage index the journey wizard sets for an archived feature (M29), that the refusal wording is used only for an archived story (M36), that an injected `fs` never falls back to the real archive (M19), the weekly report line (M51), the status report with an unusable archive (M50), feature lookup by id (M07), or that the resolver swallows a vanished state file (M48). Tests R1 to R8 now cover each; every one of those mutations is killed (table).

**L1 (LOW): AC7 asks for under 30 seconds on its own; a cold first run took 35.5 s on this machine** (the builder reports 23 s cold, 4 s warm; every later run here took 4 to 5 s). The time goes to the first read of the 2 MB archive file and the child process that loads `server.js`. The test's own hang guard is 60 s, so it does not fail, but AC7 as worded is not strictly met on a cold disk. Suggested: reword AC7 to "under 60 seconds cold and about 5 seconds warm", or accept.

**L2 (LOW): the guard's floor will fail the next story.** `tests/check-sarm-s1-reader-merge.js` T10 asserts the inventory still has at least 20 rows marked `sarm-s2`. After this story 23 remain, so as soon as sarm-s2b (or sarm-s2a-style re-marking in sarm-s2c) moves four more rows the floor fails. Not a defect of this story; sarm-s2b should lower the floor (or derive it) in the same commit that re-marks rows. The re-marking itself (16 rows to `sarm-s2a (built)`) does not blind the guard: the textual scan still flags any converted file that regresses to an active-only reader (it is no longer in the register, so it would be reported as an unregistered reader), the tolerant dashboards are existence-checked, and T10's cross-check of the remaining `sarm-s2` rows against the register still runs for the 23 rows s2b and s2c own.

**L3 (LOW): `server.js` local-first function: a state file whose JSON is `null` or a primitive now falls through to the remote fetch.** `Object.defineProperty` on `null` throws inside the existing `try`, so the warning path runs. Before, the function returned `null`. A real state file is never `null`; behaviour is arguably better. Also, nothing calls the new `findFeature` on the returned state: `feature-list.js` is the only consumer and reads only `state.features`, so the capability is dormant until a consumer uses it (the story and Decision 12 say so; the pages that need slug lookup use the converted adapters directly).

**L4 (LOW): the approval refusal depends on where the state file is.** The archived-story refusal is chosen after `processApproveCommentEvent` fails, and the archive is looked up under the grandparent of `PIPELINE_STATE_PATH`. If that variable points at a file that is not in `<root>/.github/`, the lookup misses and the generic failure message is thrown. Nothing is written in any case (the archive file is never opened for writing, tested by hashes in T11). `lookupStory` swallows every error (mutation M49 survives: the failing branch is unreachable without a broken module).

**L5 (LOW): style.** Two governed files carry a require on an existing line (`cli-outer-loop.js` line 9, `journey.js` line 5) so that cited line numbers stay true. All 260 `file`, `line` and `text` citations in `governance/check-list.json` were re-checked here against the working files (script in the session scratch folder): 260 match, 0 mismatch; `tests/check-gac-s1-check-list.js` passes 56. Test-only exports `_storyNames`, `_lookupStory` and `_defaultProcessDorApproval` are harmless: the first two only read, and the third is the same function the module already uses by default; none is reachable from request data.

## Checks against the review brief

1. **Acceptance criteria and tests.** AC1 to AC7 each have tests that fail when the behaviour is removed (mutation table), once the added tests are counted; AC1's "merged feature" is finding M1. AC4 (report adds one line, body unchanged, no line when there is no archive): T16 and R7. AC5 (register): T19, T20 and mutations M46, M47 killed. AC6 (six files identical): T21, and a diff against master showed only the 15 files in the contract changed.
2. **Hidden lists.** The playback list, the journey non-terminal list, the feature list built from the local-first state and the dashboards and picker (source assertions) all stay active-only (T8, T9, T14, T17). Archived features resolve by slug only (R2 shows the feature id does not open a page).
3. **`server.js` return value.** `findFeature` is defined non-enumerable on the parsed state; `Object.keys`, `JSON.stringify`, `Object.assign`, spread and `structuredClone` all drop it and keep the active `features` (checked directly and in R6), so nothing that enumerates, serialises or copies the state can show an archived feature; a consumer that copies the state loses archived-by-slug resolution but gets no wrong data (it gets a plain state). Mutation M43 (an archived feature pushed into `features`) is killed by T14.
4. **Layout with `src/` but no `scripts/`.** Ran for real: copied `src/` and the two state files to a scratch folder with no `scripts/`, loaded the eight edited modules (all load), and ran `findFeature`, `_lookupStory` and `_storyNames` against a real archived feature and story there: all found with `archived: true`. No file under `src/` requires `scripts/` (T18 and a search). Also ran on Linux (below).
5. **Partly archived feature.** See M1.
6. **Approval for an archived story.** T11 and R4: refused with a message naming the story and the archive, nothing written (hashes of both files unchanged); an active or unknown story never gets the archived wording.
7. **Guard register.** See L2; mutations M46 and M47 are killed, and `tests/check-sarm-s1-reader-merge.js` passes 35.
8. **Governed line numbers.** See L5.
9. **Public wording.** The diff contains none of the weakness words in a weakness sense, and no operating system login name or home path (searched the added lines).
10. **Test-only exports.** See L5.

## Neighbour tests (three, now fixed on the review branch)

`check-cat-s1-core-trace-builder` (a 50 ms walk budget, measured 79.9 ms), `check-cat-s3-divergence-classification` (two assertions) and `check-cat-s4-features-page-integration` (a 100 ms budget, flaky) used the real feature `2026-04-19-skills-platform-phase4` (its folder is `artefacts/archived/2026-04-19-skills-platform-phase4`, 205 files) as a feature missing from the state file. It now sits in the archive file, so the lookup registers its stories and costs time. The decision is mechanical (Decision 14, resting on the owner's standing instruction for small mechanical contract additions, open to the owner's review at the pull request): each test builds a temporary root with an empty state file and a copy of that folder under the slug `sarm-s2a-unregistered-phase4-copy`, which is in neither state file, and calls the same functions with that root and slug; assertions, the 205 count and the time budgets are unchanged. The three files are added to the contract's file list. Each passes alone (26, 12 and 32 tests), alone on Linux, and `check-cat-s5-artefact-fetch-integration` (25) and `check-gac-s1-check-list` (56) still pass.

## Mutation table

Harness `mut.js` in the session scratch folder (each mutation applied to the working file, the new test file run, the file restored afterwards and `git status` checked clean). 51 mutations defined; M12 did not apply (the find text did not match), so 50 ran. First run against the builder's 22 tests: 28 killed, 21 survived (M01 to M50). After tests R1 to R8: 42 killed, 8 survive, all classified below.

| Id | Mutation | First run | After R1 to R8 | Killed by |
|---|---|---|---|---|
| M01 | findFeature always reads the archive | killed | killed | T1, T2, T4, T5 |
| M02 | active hit flagged archived | killed | killed | T1, T4, T5, T13 |
| M03 | merged hit always flagged archived | survived | survives | equivalent: a hit in the merged view that is not active is always archived |
| M04 | merged hit never flagged archived | killed | killed | T3, T5, T13 |
| M05 | archive never loaded | killed | killed | T3, T5, T6 to T10, T13 |
| M06 | a throwing merge propagates | killed | killed | T4, T5 |
| M07 | feature match by slug only | survived | killed | R1 |
| M08 | feature match by id only | killed | killed | T1 to T10, T13 |
| M09 | completedStories branch off | killed | killed | T19 (the guard's parity) only; dead through findFeature (M1) |
| M10 | stories branch off | survived | survives | dead code through findFeature (M1), kept for parity |
| M11 | fully archived feature not taken | killed | killed | T3, T5 to T10, T13 |
| M12 | archived marker dropped | not applied | not applied | |
| M13 | archived feature appended not prepended | survived | survives | equivalent (order does not change a find by slug) |
| M14 | no copy on an active hit | survived | survives | equivalent (every call parses the files afresh) |
| M15 | archive `features` shape unchecked | survived | survives | equivalent (a non-list is a miss either way) |
| M16 | findFeature appends to the archive file | killed | killed | T4 |
| M17 | active file never matches | killed | killed | T1, T2, T4, T5 |
| M18 | artefact-trace fallback off | killed | killed | T6 |
| M19 | artefact-trace injected-fs guard removed | survived | killed | R8 |
| M20 | artefact-trace slug check removed | survived | killed | R2 |
| M21 | feature-story-structure fallback off | killed | killed | T7 |
| M22 | feature-story-structure slug check removed | survived | killed | R2 |
| M23 | playback fallback off | killed | killed | T8 |
| M24 | playback slug check removed | survived | killed | R2 |
| M25 | journey helper returns null | killed | killed | T9 |
| M26 | journey allowlist fallback off | killed | killed | T9 |
| M27 | journey backfill fallback off | killed | killed | T9 |
| M28 | journey slug check removed | survived | killed | R2 |
| M29 | wizard ignores the archived feature's stage | survived | killed | R3 |
| M30 | allowlist fallback even when the state is unreadable | survived | survives | equivalent (the lookup reads the same unreadable state and misses) |
| M31 | roadmap does not count archived as registered | killed | killed | T10 |
| M32 | roadmap tracked-slug skip removed | survived | survives | equivalent (only avoids a lookup) |
| M33 | roadmap marks every unknown slug registered | killed | killed | T10 |
| M34 | teams lookup returns null | killed | killed | T11 |
| M35 | teams refusal message removed | killed | killed | T11 |
| M36 | teams says archived for any hit | survived | killed | R4 |
| M37 | teams always looks in its own root | killed | killed | T11 |
| M38 | outer-loop archive lookup off | survived | killed | R5 |
| M39 | outer-loop always looks up (duplicate names) | survived | killed | R5 (pins the no-second-lookup behaviour; by design) |
| M40 | server: no `findFeature` on the state | killed | killed | T13 |
| M41 | server: `findFeature` enumerable | survived | killed | R6 (and the child run) |
| M42 | server: resolver uses the wrong root | killed | killed | T13 |
| M43 | server: archived feature pushed into `features` | killed | killed | T14 |
| M44 | status report line removed (both reports) | killed | killed | T16 |
| M45 | status report count off by one | killed | killed | T16 |
| M46 | register renames the journeys entry | killed | killed | T10, T19, T20 |
| M47 | unscanned tolerant list names a missing file | killed | killed | T10, T19, T20 |
| M48 | server: resolver error not swallowed | survived | killed | R6 |
| M49 | teams lookup error propagates | survived | survives | by design: unreachable without a broken module (L4) |
| M50 | status report counts a non-list archive | survived | killed | R7 |
| M51 | weekly report line removed | not in first run | killed | R7 |

Survivors after the additions: M03, M13, M14, M15, M30, M32 (equivalent), M10 (dead code, M1), M49 (by design). No survivor is a real gap.

## Timings (seconds, wall time alone, Windows)

`tests/check-sarm-s2a-reader-merge.js`: 35.5 cold first run, 4 to 5 warm (30 tests). `check-sarm-s1-reader-merge.js` 3 to 4. The three trace tests under 1 each. On Linux (Ubuntu 22.04 under WSL, a fresh clone of the review branch merged with origin/master): the new test file 4 s and 29 tests at that commit (30 now), the guard 3 s.

## Ran and passed

On Windows, each alone: `check-sarm-s2a-reader-merge` (30), `check-sarm-s1-reader-merge` (35), `check-cat-s1` (26), `check-cat-s3` (12), `check-cat-s4` (32), `check-cat-s5` (25), `check-gac-s1-check-list` (56), `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js` (947 stories, 0 fail). On Linux, a fresh clone of review/sarm-s2a merged with master: the new file, the guard, the three trace tests and the gate-list check all pass (the new file was 29 tests then; R8 was added afterwards and passes on Windows).

## Not run

CI (the GitHub workflows), the full suite (`npm test` makes real commits and pulls), the trial branch `chore/archive-completed-features-2026-12-23` with the change applied (verification scenarios 4 and 5), the browser pages themselves, the roughly 350 other tests that mention an edited file (the builder ran them; this review reran only the neighbours named in the brief and the ones above), and the Linux run after R8 was added.
