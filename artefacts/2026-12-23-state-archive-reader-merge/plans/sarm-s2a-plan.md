# Implementation plan: sarm-s2a (web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them)

**Story:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s2a.md
**Test plan:** artefacts/2026-12-23-state-archive-reader-merge/test-plans/sarm-s2a-test-plan.md
**Contract:** artefacts/2026-12-23-state-archive-reader-merge/dor/sarm-s2a-dor-contract.md
**Branch:** feature/sarm-s2a (worktree .worktrees/sarm-s2a, from master at dc3a3d5d9)

## Tasks

1. List the consumers of the value the local-first function in `src/web-ui/server.js` returns, and decide how archived features are marked (the open point from review finding 2a-M1). Done at the start of the build by searching `src/` for `setFetchPipelineState` and `fetchPipelineState`. Result: the local-first function is passed to `setFetchPipelineState` in `src/web-ui/adapters/feature-list.js`, and `listFeatures` is its only consumer; it builds the feature list from `state.features`. `src/web-ui/modules/product-rollup.js` and `src/web-ui/modules/repo-work.js` use their own `fetchPipelineState`, which reads a connected repository through the Contents API adapter and does not use the local-first function; `playback-evidence.js` and `routes/products.js` also go through that second reader. Decision (recorded as Decision 12): the returned object keeps `features` as the active list only, so the only list consumer cannot show an archived feature and `feature-list.js` (not in the contract) needs no edit; archived features are resolved through a non-enumerable `findFeature(slugOrId)` function on the returned object, which calls `findFeature` from `src/enforcement/state-archive-lookup.js`. Nothing is added to `features` and no marker is written anywhere.
2. Write the failing tests in `tests/check-sarm-s2a-reader-merge.js` (T1 to T22 of the test plan, plus the guard-register checks) and add the file to the npm test chain next to `check-sarm-s1-reader-merge.js`. Commit red with the failing count.
3. Add `findFeature` to `src/enforcement/state-archive-lookup.js` (the same rule as `findFeature` in `scripts/lib/pipeline-state-loader.js`; `findStory` unchanged). Parity tests T1 to T5 go green.
4. Convert the readers, one commit per group, lookup only, existing slug allowlists and path guards kept: `artefact-trace.js`, `feature-story-structure.js`, `playback.js`, `journey.js`, `products.js`, `teams-adapter.js`, `cli-outer-loop.js`.
5. Wire the local-first function in `src/web-ui/server.js` (its own task, per the injectable-adapter rule): a named function that returns the active state with the non-enumerable `findFeature`, falls back to the remote fetch exactly as before when the local file is absent or unparsable.
6. Add the `N features archived` line to `scripts/generate-status-report.js` (the body is unchanged; the line appears only when the archive file exists).
7. Edit the register of `tests/check-sarm-s1-reader-merge.js` as AC5 says, and record the build in the inventory's story column.
8. Run the targeted tests (the new file, `check-sarm-s1-reader-merge.js`, every test that touches a changed file) and `node scripts/check-pipeline-state-integrity.js`; write the results below.

## Results

Recorded after the build, below.
