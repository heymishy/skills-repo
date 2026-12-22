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
