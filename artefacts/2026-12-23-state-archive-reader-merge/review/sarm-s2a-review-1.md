# Review report: sarm-s2a (web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them)

**Story slug:** sarm-s2a
**Review date:** 2026-12-23
**Run:** 1
**Story file:** `artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md`
**Track:** short (no discovery or benefit-metric file exists by design; traceability is judged against the story's Benefit Linkage plus `reference/reader-inventory.md` and the guard register)
**Categories run:** A, B, C, D, E; F, G and H are not applicable

## Independence statement

This review was written by the same assistant session that wrote the story and the test plan, one pass later. It is a self-review, not an independent one, and it cannot catch a misreading the author made twice. The owner or a second reviewer should treat the findings below as a checklist the author ran, not as a second opinion. The definition of ready records this limit as a warning (W-REVIEW).

## FINDINGS

**HIGH: none.**

### MEDIUM

**2a-M1 (Category C, AC quality): AC3 depends on an unenumerated set of consumers.** The local-first function in `src/web-ui/server.js` returns the whole state object, which different pages use as a feature list and as a lookup. How archived features are marked so list consumers can hide them (a transient feature-level `archived: true`, or a separate lookup) is a design choice to make against the real consumers. Recommended action taken: the first plan task lists the consumers, T14 asserts the list is active-only, and the choice is recorded as a decision at build. Remaining risk: accepted.

**2a-M2 (Category E, architecture): `src/` must not require `scripts/`.** The deployed image copies `src/` only (the `Dockerfile` has `COPY src/ ./src/` and no `scripts/`), and `playback.js` records a past hotfix for exactly this. The story uses `state-archive-lookup.js` with a parity test (T5) against the scripts loader, and T18 scans `src/` for any require of `scripts/`. Recorded as Decision 6.

**2a-M3 (Category D, scope): the register edit touches a file owned by sarm-s1.** All three stories edit only the register of `tests/check-sarm-s1-reader-merge.js`; because they build in order (s2a, s2b, s2c) the edits do not collide, and AC5 states exactly which entries this story removes. If the stories are built out of order the register edits conflict; the build order is stated in each story and the DoR.

### LOW

**2a-L1 (Category A):** the owner decision "hidden from lists" turns the seven dashboard and report rows (and the journeys picker) into register reclassifications, not code changes (Decision 7). The one behavioural addition is the "N features archived" line, which the sarm-s1 recommendation allowed.

**2a-L2 (Category C):** the unscanned files (dashboards, `teams-adapter.js`, `journey.js`, `products.js`) are on a separate list in the guard test, not in the scanned register; AC5 names them so the build edits the right list.

### Claims verified against the code

- `artefact-trace.js` (about 47), `feature-story-structure.js` (about 51), `playback.js` (about 197), `teams-adapter.js` (about 121), `journeys.js` (about 804), `cli-outer-loop.js` (about 346) and `server.js` (about 1790) each read the active file alone; read on 2026-12-23.
- The `Dockerfile` copies `src/` and not `scripts/`.
- The register counts: 23 scanned `known-pending` plus 16 unscanned, 39 in all.

## Verdict

**Pass with no HIGH finding** (self-review, not independent). Three MEDIUM findings are addressed or accepted as recorded above.
