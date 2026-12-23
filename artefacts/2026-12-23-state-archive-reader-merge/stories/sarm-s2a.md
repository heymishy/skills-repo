## Story: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (state archive reader merge, part 2a)

**Story ID:** sarm-s2a
**Track:** short
**Feature folder:** artefacts/2026-12-23-state-archive-reader-merge/ (sarm is short for state archive reader merge)
**Build order:** sarm-s1 (merged), then sarm-s2a, then sarm-s2b, then sarm-s2c. This is the first of three stories cut from the original sarm-s2 (owner answer to question 9: "Split in three (Recommended)", 2026-12-23). The other two are `stories/sarm-s2b.md` (state-changing commands, integrity script, trace validation) and `stories/sarm-s2c.md` (CI script, assurance gate workflow, converted tests).

## User Story

As a **platform owner**,
I want to **have the web pages, adapters, approval lookup and outer-loop lookup under `src/` find an archived feature or story by slug or id, while boards and lists of active work keep hiding archived features**,
So that **archiving finished features out of `.github/pipeline-state.json` never makes a direct link, a trace page, a playback page or an approval event fail with "feature not found"**.

## Benefit Linkage

**Metric moved:** the same metric as sarm-s1: tests and tools that fail with "feature not found", "story not found" or "story artefact not found" after features are moved to the archive file. The guard register in `tests/check-sarm-s1-reader-merge.js` held 39 `known-pending` files when sarm-s2 was written; this story removes 8 of them by conversion and reclassifies 8 more as `tolerant` (see AC5), leaving 23 for sarm-s2b and sarm-s2c. Target after this story: those 16 entries are off the `known-pending` list, measured by the guard and by the full suite on the trial branch (`chore/archive-completed-features-2026-12-23`) with the change applied.
**How:** `src/enforcement/state-archive-lookup.js` (self-contained, added in sarm-s1 for `findStory`) gains `findFeature`; the `src/` readers use it. Code under `src/` never requires `scripts/` because the deployed image copies `src/` only (Decision 6).

## Owner decisions this story applies

Archived features are hidden from boards and lists of active work but resolvable by slug; the archive file is read lazily, only when a lookup misses (sarm-s1 sign-off, questions 1 and 3).

## What changes (the exact file list is in the DoR contract)

1. **Helper:** `src/enforcement/state-archive-lookup.js` gains `findFeature(repoRoot, slugOrId)` returning `{ feature, archived }` or `null`, same rules as `findStory`.
2. **Readers that resolve an archived feature by slug:** `src/web-ui/adapters/artefact-trace.js` (about line 47), `src/web-ui/adapters/feature-story-structure.js` (about 51), `src/web-ui/routes/playback.js` (feature lookup about 197 and the discovery and benefit-metric read; the feature list stays active-only), `src/web-ui/routes/journey.js` (slug allowlist about 5816 and backfill about 5582; the non-terminal list stays active-only), `src/web-ui/routes/products.js` (roadmap cross-reference about 1783), `src/approval-channel/adapters/teams-adapter.js` (story by id, about 121), `src/enforcement/cli-outer-loop.js` (story id and slug names, about 346), and the local-first branch in `src/web-ui/server.js` (about 1790).
3. **Hidden from lists, by the owner's decision:** the six `dashboards/` files, the feature picker in `src/web-ui/routes/journeys.js` and the body of `scripts/generate-status-report.js` keep reading the active file; the report gains one line giving the number of archived features.
4. **Guard register:** `tests/check-sarm-s1-reader-merge.js` is edited only in its register (AC5).

## Architecture Constraints

- ADR-012 (platform-agnostic) and the CommonJS guardrail: plain Node, no new dependency. ADR-013 (shared governance package): `src/enforcement/` stays self-contained; nothing under `src/` may require `scripts/` (the deployed image copies `src/` only; a past hotfix noted in `src/web-ui/routes/playback.js` fixed exactly that).
- ADR-011 (artefact-first): this story and its folder are the chain for the new test file and the archive-aware lookups.
- ADR-003 (schema-first): no field is added to the state file or the schema; the transient `archived` marker is never written back.
- ADR-002 (gates use evidence fields): only where a feature or story is looked up changes, not what any gate judges.
- ADR-008 (the definition of ready contract is binding at pre-merge): every file is listed in the contract; the build stops and reports rather than touching another.
- Platform change policy in `CLAUDE.md`: `src/enforcement/` and `scripts/` change by pull request only; no state file is edited by this story.
- Constraint: existing slug allowlists and path guards in `journey.js`, `playback.js` and others are kept; an archived feature passes an allowlist only because the lookup finds it.
- Constraint: tests that read committed files tolerate CRLF line endings and never freeze a copy of a file other stories edit.
- Public repository: wording in code, messages and artefacts stays neutral.

## Dependencies

- **Upstream:** sarm-s1 (merged: the loader, `state-archive-lookup.js` with `findStory`, the guard).
- **Decisions:** `decisions.md` (Decisions 1 to 11), `reference/reader-inventory.md`, `reference/owner-questions.md`.
- **Downstream:** sarm-s2b and sarm-s2c both need the `findFeature` helper from this story, and all three edit the guard register in order.

## Acceptance Criteria

**AC1:** Given a root whose active file holds feature F1 and whose archive file holds feature F2 (fully archived) and a feature F3 that is also active with some stories only in the archive (both partial formats, `completedStories` and `stories`), When `findFeature` from `src/enforcement/state-archive-lookup.js` is called for each, Then F1 is returned with `archived: false` without the archive file being read, F2 with `archived: true`, F3 (a feature that is still active) as its active copy with `archived: false` and without the archive file being read, so the archived stories of F3 are found by `findStory` and not through `findFeature`, an unknown slug returns `null`, a missing, empty or malformed archive (or one holding a null entry) is a miss and not an error, neither file changes, and the result equals that of `findFeature` in `scripts/lib/pipeline-state-loader.js` for every one of these inputs (a parity test).

**AC2:** Given an archived feature (only in the archive file), When each of `artefact-trace.js`, `feature-story-structure.js`, the playback feature lookup and read, the journey slug allowlist and backfill, the products roadmap cross-reference, the `teams-adapter.js` story lookup and the `cli-outer-loop.js` story-name lookup is run against a temporary root, Then each resolves it exactly as it would a feature in the active file (same output for the same data), and for a slug in neither file each behaves as before (its existing not-found result, including the allowlist rejecting an unknown or path-like slug).

**AC3:** Given the same temporary root, When the local-first branch of `setFetchPipelineState` in `src/web-ui/server.js` is exercised through the real wiring (not a stub) for a feature in the active file and one only in the archive, Then both are resolvable by slug through what it returns; a feature list built from it shows the active feature and not the archived one; and when the local file is absent or unparsable it falls back to the remote fetch exactly as before.

**AC4:** Given the report script, the six dashboard files and the journeys feature picker, When each is run or read against a root with archived features, Then the dashboards and the picker show active features only (unchanged), the report body is unchanged and the report adds one line `N features archived` (N from the archive file; omitted when there is no archive file).

**AC5:** Given the guard test `tests/check-sarm-s1-reader-merge.js`, When it runs after this story, Then the following eight entries are no longer `known-pending` because their files are converted: `src/web-ui/adapters/artefact-trace.js`, `src/web-ui/adapters/feature-story-structure.js`, `src/web-ui/routes/playback.js`, `src/web-ui/server.js`, `src/approval-channel/adapters/teams-adapter.js`, `src/enforcement/cli-outer-loop.js`, `src/web-ui/routes/journey.js` and `src/web-ui/routes/products.js` (a converted file that no longer triggers the guard is removed from the register rather than left stale); and the following eight are registered `tolerant` with the owner decision as one-line reason: `src/web-ui/routes/journeys.js`, `scripts/generate-status-report.js` and `dashboards/artefact-content.js`, `canvas.html`, `pipeline-adapter.js`, `pipeline-viz.html`, `pipeline.html`, `review.html`; every other entry is unchanged and the guard's other tests still pass.

**AC6:** Given the repository after the change, When `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js`, `scripts/lib/pipeline-state-loader.js` and `src/web-ui/modules/repo-work.js` are compared with master, Then they are byte-identical.

**AC7:** Given the new test file `tests/check-sarm-s2a-reader-merge.js`, When `npm test` runs, Then `scripts/run-all-tests.js` picks it up, it passes, and it finishes in under 30 seconds on its own; the guard and the existing tests of the edited files still pass.

## Out of Scope

- The state-changing commands, the integrity script and trace validation (sarm-s2b); the CI script, the assurance gate workflow and the converted tests (sarm-s2c).
- `src/web-ui/modules/repo-work.js` and the other connected-repository readers (owner question 2).
- A tool to move an archived feature back, the structural split of the state file, the archive script's selection rule, and any edit to the state or archive files.
- A visible "include archived" switch on boards and dashboards (a later story).

## NFRs

- **Security:** no path from request data reaches the lookup; it joins fixed relative paths to a root it is given. Existing slug allowlists and path guards are kept. Nothing is written.
- **Performance:** a lookup that hits the active file never reads the archive file. The new test file finishes in under 30 seconds.
- **Compatibility:** on today's master every edited reader behaves as before.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable except for one item to settle at build: the consumers of the `server.js` local-first return value (the first task of the implementation plan lists them, and the way archived features are marked so list consumers hide them is recorded as a decision).
