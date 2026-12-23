# Decisions: state archive reader merge

## Decision 1: one shared read-only loader, reusing mergeState, instead of editing each reader on its own

**Date:** 2026-12-23
**Context:** archiving 152 features out of the active pipeline state file broke five tests that look a feature or story up in the active file alone, and about 130 more features are still to be archived.
**Decision:** add `scripts/lib/pipeline-state-loader.js` (read-only; `loadActive`, `loadMerged`, `findFeature`, `findStory`) built on the existing `mergeState`, and convert readers to it.
**Rationale:** the merge rule already exists and is tested (`tests/check-archive.js`); a second copy per reader would drift. Reading the archive file only on a miss keeps the common lookup at the size of the active file.

## Decision 2: split into sarm-s1 and sarm-s2

**Date:** 2026-12-23
**Context:** the search found 33 must-change readers (19 non-test, 14 test) out of 244 files that mention the state file.
**Decision:** sarm-s1 is the loader, the guard test and the five known readers; sarm-s2 is the other 27 and waits for the owner's answers and the full-suite failure list.
**Rationale:** one sitting; the five known readers prove the loader on real failures; the guard's register then holds the sarm-s2 list so it cannot be forgotten.

## Decision 3: the guard is a textual scan with a register, and its limit is accepted

**Date:** 2026-12-23
**Context:** a runtime guard cannot see which lookups could meet an archived feature.
**Decision:** the guard flags any file that names the state file and calls a read without referencing the loader, `mergeState` or the archive file, requires a registered class for each, and fails on stale register entries.
**Rationale:** it makes a new reader a visible, named decision. Known limit: a reader that builds the name from pieces or reads through another file's helper is not seen; the owner's full-suite run is the second net.

## Decision 4: validate-trace is a reader and is in sarm-s2

**Date:** 2026-12-23
**Context:** `scripts/validate-trace.sh` and `.ps1` build their track map from the active file only, so an archived short-track folder (which has no discovery file) would fail the hard discovery check.
**Decision:** record it as must-change in sarm-s2, with owner question 6.
**Rationale:** found by reading the scripts, not by any failing test yet; it would only show in CI on the pull request that merges the archive.

## Decision 5: the signed-off skip in governance-package.js uses a self-contained lookup, not the scripts loader (review finding H1)

**Date:** 2026-12-23
**Context:** the independent review found that `src/enforcement/governance-package.js` required `scripts/lib/pipeline-state-loader.js`; in a layout that holds `src/enforcement` but no `scripts` folder (the temporary repository built by `tests/check-gac-s10c3b-ci-report.js`, and any consumer that receives the enforcement package alone) the require failed, a try and catch swallowed it and the signed-off skip was silently lost, failing T46, T49, T50, T51 and T63 of that test. Nothing else under `src/enforcement` depends on the scripts folder.
**Options:** (A) keep the require from scripts, make the failure loud and add `scripts` files to the copy list of `check-gac-s10c3b-ci-report.js`; (B) add a small module `src/enforcement/state-archive-lookup.js` (story lookup only, active file first, archive read only on a miss, a bad archive is a miss) used by `governance-package.js`, leaving the scripts loader unchanged for scripts and tests.
**Decision:** option B.
**Rationale:** it keeps the enforcement package self-contained, needs no edit to another story's test, and no consumer layout can lose the skip. The cost is a second small search; it is not a second merge: a parity test (H1b) compares it with the loader (built on `mergeState`) on the old-style partial, new-style partial, fully archived, epic-nested and completedStories-only shapes, and test H1 runs `checkHGates` from a copy of `src/enforcement` with no scripts folder. The same fix round also made the loader treat an archive holding a null entry as a miss (finding M1) and made the skipped child runs print a visible SKIPPED line (finding L2).
**Authority:** the extra file (`src/enforcement/state-archive-lookup.js`), its contract rows and this entry are a mechanical contract addition decided under the owner's standing delegation for mechanical contract additions. It restores the signed-off behaviour and changes none beyond it, and it is open to the owner's review at the pull request.

## Decision 6: code under src/ uses the self-contained lookup, never the scripts loader (sarm-s2)

**Date:** 2026-12-23
**Context:** the sarm-s2 readers include web pages and adapters under `src/`; the deployed image copies `src/` only (the `Dockerfile` has `COPY src/ ./src/` and no `scripts/`), and `src/web-ui/routes/playback.js` records an earlier hotfix for requiring a `scripts/` file from `src/`.
**Decision:** extend `src/enforcement/state-archive-lookup.js` with `findFeature` and use it from every `src/` reader; scripts and tests keep using `scripts/lib/pipeline-state-loader.js`. A parity test (T5) keeps the two equal.
**Rationale:** a require from `scripts/` would fail only in the deployed image, not in the test run, so the rule is stated once here and in the contract. The cost is the second small search, held equal by the parity test as in Decision 5.

## Decision 7: lists hide archived features, so readers that only build lists are recorded, not changed (sarm-s2)

**Date:** 2026-12-23
**Context:** the owner decided archived features are hidden from boards and lists of active work and resolvable by slug.
**Decision:** the six dashboard files, the journeys feature picker and the body of the status report keep reading the active file and move from "decision" to `tolerant` on the guard register with the owner decision as reason; the report gains one line giving the archived count. Lookups by slug (playback, trace, journey slug check, roadmap cross-reference, approval, outer-loop skip names) resolve archived features.
**Rationale:** the point of archiving is a short active list; changing the browser dashboards to fetch a second file is a larger change with no owner request behind it.

## Decision 8: refusal codes follow each command's existing convention (sarm-s2)

**Date:** 2026-12-23
**Context:** the owner decided `advance`, `gate-advance` and `init` refuse on an archived feature and never silently un-archive. `advance` and `gate-advance` already use exit 8 for rejected input; `init` already uses exit 2 for a slug that exists.
**Decision:** refuse with exit 8 (`advance`, `gate-advance`) and exit 2 (`init`), one shared message naming the feature and the archive file, writing nothing; `advance` also refuses a story id that exists only in the archive under an active feature, so a second copy of the story is never created.
**Rationale:** callers and tests already branch on these codes; the partial-archive case would otherwise add a duplicate story to the active copy of the feature.

## Decision 9: sarm-s2 is written as one story with a proposed split, and the workflow row is held (sarm-s2)

**Date:** 2026-12-23
**Context:** the guard register held 39 `known-pending` files when sarm-s2 was written (13 production files and 10 tests it scans, 16 it cannot), more than the 27 first estimated.
**Decision:** keep one story and one contract as asked, record a proposed three-way split (s2a readers and guard, s2b commands, integrity and trace validation, s2c CI script, workflow and tests) for the owner to accept before sign-off, and hold the workflow row until owner question 8 is answered.
**Rationale:** the ACs and tests divide cleanly along the proposed lines, so the split costs nothing to take later; shrinking scope silently was not acceptable.

## Decision 10: owner answers to the two open questions (sarm-s2)

**Date:** 2026-12-23
**Context:** two questions were put to the owner by the orchestrator after the first sarm-s2 readiness artefacts were written: how the assurance gate workflow (a policy-governed file that reads the state file inline in five places) should be changed, and how the story, found too large for one build, should be cut.
**Decision:** recorded as given. Question 8, the workflow: the answer was "Small script, separate PR (Recommended)", meaning `scripts/ci-state-lookup.js` built on the loader, each of the five workflow steps calls it, no other workflow change, owner review as for a policy-governed file, the assurance gate check must run green on the pull request, and the workflow change ships with sarm-s2c in its own pull request (not bundled with sarm-s2a or sarm-s2b). Question 9, the cut: the answer was "Split in three (Recommended)".
**Rationale:** as the owner chose; the earlier "held" status of the workflow acceptance criterion is released by the answer (it is AC2 of sarm-s2c).

## Decision 11: sarm-s2 is replaced by sarm-s2a, sarm-s2b and sarm-s2c, with the register burn-down divided between them (supersedes Decision 9)

**Date:** 2026-12-23
**Context:** Decision 9 kept one story with a proposed split; the owner chose the split (Decision 10). The original sarm-s2 files were removed from the folder (they remain in git history).
**Decision:** build in the order sarm-s1 (merged), sarm-s2a, sarm-s2b, sarm-s2c. sarm-s2b and sarm-s2c need the `findFeature` helper that sarm-s2a adds, and all three edit only the register of `tests/check-sarm-s1-reader-merge.js`, so the order matters. The 39 `known-pending` entries are cleared as follows. sarm-s2a (16): converted `src/web-ui/adapters/artefact-trace.js`, `src/web-ui/adapters/feature-story-structure.js`, `src/web-ui/routes/playback.js`, `src/web-ui/server.js`, `src/approval-channel/adapters/teams-adapter.js`, `src/enforcement/cli-outer-loop.js`, `src/web-ui/routes/journey.js`, `src/web-ui/routes/products.js`; reclassified `tolerant` by the owner's "hidden from lists" decision: `src/web-ui/routes/journeys.js`, `scripts/generate-status-report.js` and the six `dashboards/` files. sarm-s2b (7): `src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-init.js`, `src/web-ui/adapters/pipeline-state-writer.js`, `scripts/review-server.js`, `scripts/validate-trace.sh`, `scripts/validate-trace.ps1`. sarm-s2c (16): `.github/workflows/assurance-gate.yml`, `scripts/ci-audit-comment.js`, `scripts/extract-pr-slug.js`, `scripts/confirm-incident-fix.js`, and the tests `check-gpa-sc05-skills-init`, `check-bfl-s2-real-ci-failures`, `check-p4-enf-decision`, `check-p4-spike-a`, `-b1`, `-b2`, `-c`, `-d`, `check-ilce-s4-dod-handoff-reconciliation`, `check-gac-s22-state-integrity-gatechecks`, `check-enfr-s1-journey-merge-nfr-coverage` and `tests/e2e/fpd-s1-walkthrough-capture.spec.js`. After sarm-s2c the register has no `known-pending` entry. The acceptance criteria were renumbered within each story: sarm-s2a has 7, sarm-s2b has 7 and sarm-s2c has 6.
**Rationale:** each story is a separate pull request that can be reviewed and reverted alone; the workflow change (a required check) is isolated in the last one.

## Decision 12: archived features are resolved through a non-enumerable lookup on the local-first state, not mixed into the feature list (sarm-s2a)

**Date:** 2026-12-23
**Context:** the local-first function in `src/web-ui/server.js` returns the whole state object. The consumers were listed at the start of the build (plan task 1): the only consumer is `listFeatures` in `src/web-ui/adapters/feature-list.js`, which builds the feature list from `state.features`; the other readers of a connected repository's state (`product-rollup.js`, `repo-work.js`, `playback-evidence.js`) use a separate reader and do not call this function.
**Decision:** the returned object keeps `features` as the active list and gains a non-enumerable `findFeature(slugOrId)` that calls `findFeature` in `src/enforcement/state-archive-lookup.js` with the same repository root. Nothing is added to `features` and no transient marker is written anywhere.
**Rationale:** `feature-list.js` is not in the contract and cannot be edited by this story; a marker on merged features would have needed it to skip archived ones. Keeping `features` active-only means the list cannot show an archived feature, and a caller that needs a feature by slug asks the returned object. The function is not serialised with the data.

## Decision 13: the register edit, the inventory column and the status report (sarm-s2a)

**Date:** 2026-12-23
**Context:** the guard (`tests/check-sarm-s1-reader-merge.js`) exempts any file that names the archive file, and its inventory check requires every inventory row marked `sarm-s2` to stay on the known-pending lists.
**Decision:** (a) the eight converted readers are removed from the register; (b) `src/web-ui/routes/journeys.js` is reclassified `tolerant` and the six dashboard files move to a new `UNSCANNED_TOLERANT` list (existence-checked), all with the owner decision as the reason; (c) `scripts/generate-status-report.js` now names the archive file to count archived features, so the guard no longer flags it and it leaves the register instead of being listed `tolerant` (a `tolerant` entry for a file that is not flagged would be reported stale); (d) the 16 inventory rows are re-marked `sarm-s2a (built)` so the inventory check keeps matching the register without editing the guard's logic. The status report body still reads the active file only; the added line gives the number of features in the archive file and is omitted when there is no archive file; `--root <dir>` was added to the script so the report can be run against another checkout.
**Rationale:** keeps the guard test edit to its register and one existence-check line, and leaves the guard's rules unchanged.
**Authority:** mechanical consequences of AC5 and the guard's own stale rule; open to the owner's review at the pull request.

## Decision 14: three neighbour tests use a copy of the phase4 artefact folder under an unregistered slug (sarm-s2a implementation review)

**Date:** 2026-12-23
**Context:** the real feature 2026-04-19-skills-platform-phase4 is now in the archive file, so the lookup added by sarm-s2a finds it by its own slug; three tests (check-cat-s1-core-trace-builder, check-cat-s3-divergence-classification, check-cat-s4-features-page-integration) used it as a large feature that no state file registers, and failed (a 50 ms walk budget exceeded, and files no longer classed as unregistered).
**Decision:** each of the three tests now builds a temporary root holding an empty state file and a copy of the real artefact folder under the slug sarm-s2a-unregistered-phase4-copy, which is in neither state file, and calls the same functions with that root and slug. Assertions, counts (205 files) and time budgets are unchanged. The three files are added to the contract file list.
**Rationale:** keeps each test's intent (a real, large, unregistered feature) without depending on which file the real feature sits in.
**Authority:** a mechanical contract addition resting on the owner's standing instruction that small mechanical contract additions may be decided by the reviewer; open to the owner's review at the pull request.

## Decision 15: the guard's row-count floor is part of the register edit in sarm-s2b and sarm-s2c (2026-12-23)

**Context:** the independent review of sarm-s2a (finding L2) found that the guard test requires at least 20 inventory rows still marked sarm-s2, with 23 remaining, so the guard would fail on its own floor once sarm-s2b re-marks more rows.

**Decision:** the contracts of sarm-s2b and sarm-s2c name the floor as part of their register edit: lower or derive it as rows are re-marked as built.

**Rationale:** a mechanical contract addition that stops the guard failing for a reason unrelated to a reader. It rests on the owner's standing instruction for small mechanical contract additions and is open to the owner's review when the stories are signed off.

## Decision 16: sarm-s2b leaves the integrity script out of the register and adds its files to the sarm-s2a register comparison (sarm-s2b build)

**Date:** 2026-12-23

**Context:** the guard exempts any file that names the archive file, so the integrity script, now validating the archive file, is no longer flagged and a `tolerant` register entry for it would be stale; and test T20 of `tests/check-sarm-s2a-reader-merge.js` compares the register with `origin/master` and allowed only the entries sarm-s2a moved.

**Decision:** the integrity script and the seven converted files leave the register; T20 of the sarm-s2a test allows those eight files to differ from master (a two-line edit to a file outside the sarm-s2b contract). Test T18 of the new file allows exactly the same eight.

**Rationale:** otherwise the guard (stale entry) or the sarm-s2a test (entry removed) fails for a reason unrelated to a reader. Mechanical, under the owner's standing instruction for small mechanical contract additions, and open to the owner's review at the pull request.

## Decision 17: tests no longer diff files against origin/master (sarm-s2b implementation review)

**Date:** 2026-12-23

**Context:** `tests/check-sarm-s2a-reader-merge.js` T20 and the new T18 and T19 of `tests/check-sarm-s2b-reader-merge.js` compared the guard register and five files with `origin/master`, the stale-scope shape that fails on the next story (sarm-s2c) and guards nothing after the merge; the builder had grown an allowed list to keep T20 passing (Decision 16).

**Decision:** the master comparison is removed from sarm-s2a T20 (which also drops the builder's two-line edit) and from sarm-s2b T18, and sarm-s2b T19 is removed. T18 now asserts that the seven files and the integrity script are not in the register; the guard's own checks (sarm-s1 T10 and the register scan) judge every other entry. Acceptance criterion 6 (five files unchanged) rests on the pull request diff and on the byte-for-byte checks of both state files in T1 to T8. sarm-s2a T21 (six files identical to master) is removed for the same reason at the orchestrator's request, restating the owner's rule; the sarm-s2a test now has 29 tests and its acceptance criterion rests on the pull request diff and the byte-for-byte checks of T11.

**Rationale:** a test-only change resting on the owner's standing rule that tests never diff files against origin/master, applied under the owner's standing instruction for small mechanical changes; open to the owner's review at the pull request. Decision 16's mention of the T20 edit is superseded.
