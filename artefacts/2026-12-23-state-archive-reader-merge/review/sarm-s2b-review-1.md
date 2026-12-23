# Review report: sarm-s2b (state-changing commands refuse on archived features, the integrity script checks the archive file, trace validation sees archived tracks)

**Story slug:** sarm-s2b
**Review date:** 2026-12-23
**Run:** 1
**Story file:** `artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2b.md`
**Track:** short (no discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/reader-inventory.md` and the guard register)
**Categories run:** A, B, C, D, E; F, G and H are not applicable

## Independence statement

This review was written by the same assistant session that wrote the story and the test plan, one pass later. It is a self-review, not an independent one, and it cannot catch a misreading the author made twice. The owner or a second reviewer should treat the findings below as a checklist the author ran, not as a second opinion. The definition of ready records this limit as a warning (W-REVIEW).

## FINDINGS

**HIGH: none.**

### MEDIUM

**2b-M1 (Category A and C): the partial-archive duplicate.** `advance` on a story id that exists only in the archive under a feature still in the active file would today create a second copy of the story in the active feature. AC1 and T2 cover it. Remaining risk: none beyond the build.

**2b-M2 (Category C): the integrity script's cross-story rules were not fully read.** The part read (collection and per-story checks) has no rule resolving a story by id across features; the script is long. AC4's last sentence and T16b make the build confirm it and amend the story if a rule is found. Verify at build.

**2b-M3 (Category E, architecture): the refusal in `src/enforcement/` must stay self-contained.** It uses `state-archive-lookup.js` (with the `findFeature` from sarm-s2a), not the scripts loader, per Decision 5 and Decision 6. The validate-trace scripts and the integrity script are outside `src/` and may read the archive file directly.

**2b-M4 (Category D, scope): this story edits the guard register after sarm-s2a.** Out-of-order builds would conflict; the build order is stated in the story and the DoR (warning W-ORDER).

### LOW

**2b-L1 (Category C):** exit codes are fixed by AC1 (8, 8, 2) from the existing conventions. The owner's recommendation named exit 8 for refusals generally; `init` keeps its existing duplicate-slug code 2. Recorded in Decision 8 for the owner.

**2b-L2 (Category D):** `pipeline-state-writer.js` and `review-server.js` were not in the first list of "commands" but write the state file, so they refuse too.

### Claims verified against the code

- `cli-advance.js` exits 8 for its failures (lines 81 to 294); `cli-init.js` exits 2 for a duplicate slug (line 75); `cli-gate-advance.js` exits 8 (lines 195 to 212) and looks the feature up at about lines 37 and 243.
- `validate-trace.sh` builds `track_map` from the active file (line about 141) and exempts tracks without discovery (about 201); `validate-trace.ps1` reads the track map from the state file (about line 83).
- `review-server.js` reads the state at line 98 and writes it back (about 122).

## Verdict

**Pass with no HIGH finding** (self-review, not independent). Four MEDIUM findings are addressed, held for the build or accepted as recorded above.
