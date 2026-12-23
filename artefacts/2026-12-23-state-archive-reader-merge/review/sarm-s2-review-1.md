# Review report: sarm-s2 (every remaining reader and writer of the pipeline state file handles archived features correctly)

**Story slug:** sarm-s2
**Review date:** 2026-12-23
**Run:** 1
**Story file:** `artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2.md`
**Track:** short (no discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/reader-inventory.md` and the guard register)
**Categories run:** A, B, C, D, E; F, G and H are not applicable (no journey, skills or journeys route test file is in scope for a new assertion)

## Independence statement

This review was written by the same assistant session that wrote the story and the test plan, one pass later. It is a self-review, not an independent one, and it cannot catch a misreading the author made twice. The owner or a second reviewer should treat the findings below as a checklist the author ran, not as a second opinion. The definition of ready records this limit as a warning (W-REVIEW).

## FINDINGS

**HIGH: none.**

### MEDIUM

**2-M1 (Category B and D, size): the story is too large for one build.** It touches about 40 files in eight groups and two shells. Complexity is rated 3 and the scope is unstable. Recommended action: split before the build into sarm-s2a (the helper `findFeature`, the `src/` and web readers, the `server.js` branch, the register and guard edit: AC1 to AC3, AC10, AC12), sarm-s2b (the refusals, the integrity script, validate-trace: AC4, AC5, AC6, AC9) and sarm-s2c (the CI script, the workflow, the converted tests: AC7, AC8, AC11), each with its own test file and contract; AC13 and AC14 apply to each. The ACs and tests are written so they divide cleanly along these lines. Left as one story because the owner asked for the whole remaining scope; the split is the owner's decision (see the definition of ready, W-SPLIT-2).

**2-M2 (Category C, AC quality): AC3 depends on an unenumerated set of consumers.** The local-first function in `src/web-ui/server.js` returns the whole state object, which different pages use as a feature list and as a lookup. How archived features are marked so the list consumers can hide them (a transient feature-level `archived: true`, or a separate lookup) is a design choice to be made against the real consumers. Recommended action taken: the test plan's first implementation task lists the consumers, T14 asserts the list is active-only, and the choice is to be recorded as a decision at build. Remaining risk: accepted.

**2-M3 (Category E, architecture): `src/` must not require `scripts/`.** The deployed image copies `src/` only (the `Dockerfile` has `COPY src/ ./src/` and no `scripts/`), and `src/web-ui/routes/playback.js` records a past hotfix for exactly this. The story therefore extends `src/enforcement/state-archive-lookup.js` and uses it from `src/`, with a parity test (T5) against the scripts loader. Recorded as Decision 6. Remaining risk: the second search has to be kept equal to `mergeState` by the parity test.

**2-M4 (Category C): AC8 (the workflow) is held on owner question 8** and cannot be built or signed until it is answered. Recommended action taken: question 8 is written out with a recommendation in `reference/owner-questions.md`; the AC and the contract row say they are held.

**2-M5 (Category A): the integrity script's "rules that need a story must find archived ones".** The part of the script read (collection of stories and per-story checks, `collectStories` and `checkStory`) has no cross-story lookup rule; the story therefore adds the one-time archive check (AC9) and no lookup change. If the build finds a cross-story rule (for example one that resolves an upstream story by id) it must use the merged view and the story is amended with a test. Verify at build.

### LOW

**2-L1 (Category A):** the owner decisions say archived features are hidden from lists; the six dashboard files, the feature picker and the report body therefore do not change, which turns seven "decision" rows in the inventory into register reclassifications (AC10). The one behavioural addition is the "N features archived" line in the report, which the sarm-s1 recommendation allowed ("could carry one line").

**2-L2 (Category C):** the exit codes are fixed by AC4 (8 for `advance` and `gate-advance`, 2 for `init`) from the existing conventions in the three files; the owner's recommendation named exit 8 for refusals generally, so `init` is a small departure kept to its existing duplicate-slug code. Recorded for the owner in the report.

**2-L3 (Category D):** the register contained 39 `known-pending` files at the date of writing (13 production files and 10 tests scanned, 16 listed as not scannable), against the 27 first estimated in sarm-s1; the difference is the three verify-at-build tests, the dashboards and files the inventory counted as "decision" or "verify-at-build", and files the scan flagged later (`cli-gate-advance.js`, `generate-status-report.js`).

**2-L4 (Category A):** `scripts/confirm-incident-fix.js` only takes the state path and passes it on; the file was not found to look a story up. It is in the contract as "change only if it does" and the build confirms.

### Claims verified against the code

- `cli-advance.js` (line about 149), `cli-gate-advance.js` (about 37 and 243), `cli-init.js` (about 73), `cli-outer-loop.js` (about 346), `artefact-trace.js` (about 47), `feature-story-structure.js` (about 51), `playback.js` (about 197), `teams-adapter.js` (about 121), `journeys.js` (about 804), `server.js` (about 1790) and `review-server.js` (about 98) each read the active file alone; read on 2026-12-23.
- `cli-advance` returns exit 8 for its failures and `cli-init` returns exit 2 for a duplicate slug (read in the files).
- `.github/workflows/assurance-gate.yml` reads the state file inline at lines 35, 129, 138, 170 and 231 (five reads).
- `scripts/validate-trace.sh` builds `track_map` from the active file only (line about 141) and exempts tracks without discovery (line about 201).
- The `Dockerfile` copies `src/` and not `scripts/`.

## Verdict

**Pass with no HIGH finding** (self-review, not independent). Five MEDIUM findings are addressed, held or accepted as recorded above; 2-M1 is a recommendation to split that the owner decides.
