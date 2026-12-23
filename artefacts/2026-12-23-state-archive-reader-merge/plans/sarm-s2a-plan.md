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

Red (commit dd87fb4dc, before any implementation): `tests/check-sarm-s2a-reader-merge.js` 16 failed, 6 passed of 22 (the six that pass check behaviour that is already true on master: the lists stay active-only, the dashboards stay active-only, `src/` files do not require `scripts/`, six files identical to master, the runner picks the file up, and the fall-back to the remote fetch).

Green: 22 passed, 0 failed (about 4 seconds when warm, 23 seconds on the first cold run, which includes a child process that loads `server.js` and a run of the guard). `tests/check-sarm-s1-reader-merge.js` 35 passed, 0 failed. `node scripts/check-pipeline-state-integrity.js` 947 stories, 0 fail. `node scripts/check-gate-list.js` OK.

Neighbour tests: every test file that mentions a changed file (351 files, found by search, run without the full suite) was run alone. After two fixes (the governance list cites line numbers in `src/enforcement/cli-outer-loop.js` and `src/web-ui/routes/journey.js`, so the new requires were put on an existing line and the story-names edit was kept the same length) the only failures that are not also failures on master are `check-cat-s1-core-trace-builder.js` (walk under 50 ms), `check-cat-s3-divergence-classification.js` and `check-cat-s4-features-page-integration.js` (walk under 100 ms). All three use the real feature `2026-04-19-skills-platform-phase4` as a feature that is absent from the state file; that feature is now in the archive file on master, so the lookup finds it, its stories are registered, and the archive read costs time. Those three tests are outside the contract and were not edited; see the report. Three `check-lpw-*` tests and the Playwright specs run by Node fail on master too.

## Deviations

- Decision 12 and Decision 13 in decisions.md record the `server.js` return value, the register and inventory edits and the status report.
- `src/enforcement/cli-outer-loop.js` exports `_storyNames` and `teams-adapter.js` exports `_lookupStory` and `_defaultProcessDorApproval` for the tests.
- A story that exists only in the archive file is found by the approval lookup, but its sign-off is refused with a clear message and nothing is written (the archive file is never edited and the story is not put back).
