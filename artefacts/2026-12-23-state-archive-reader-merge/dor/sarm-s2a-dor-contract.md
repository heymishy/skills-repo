# Contract Proposal: Web pages, adapters and approval lookups find archived features by slug, and lists keep hiding them (sarm-s2a)

**What will be built:** `findFeature` added to `src/enforcement/state-archive-lookup.js`; the lookups in the readers of group 2 of the story; the local-first branch in `src/web-ui/server.js`; one added line in `scripts/generate-status-report.js`; the register edit in `tests/check-sarm-s1-reader-merge.js`; a new test file `tests/check-sarm-s2a-reader-merge.js`; the plan and review records under the artefact folder.

**What will NOT be built:** no edit to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js` or `scripts/lib/pipeline-state-loader.js`; no change to `src/web-ui/modules/repo-work.js`; no change to the six `dashboards/` files, the feature picker in `src/web-ui/routes/journeys.js` or the body of the status report (they stay active-only by the owner's decision); nothing in sarm-s2b or sarm-s2c (`cli-advance.js`, `cli-gate-advance.js`, `cli-init.js`, `pipeline-state-writer.js`, `review-server.js`, the integrity script, `validate-trace.sh` and `.ps1`, the CI scripts, the workflow, the converted tests). No file under `src/` may require a file under `scripts/`.

**How each AC will be verified:** the test plan's table, then the verification script by hand (scenarios 4 and 5 need a scratch worktree of the trial branch).

**Platform change policy rows (governed paths change by pull request only, with the owner's review):**

| Path | Governed by | Note |
|------|-------------|------|
| `src/enforcement/state-archive-lookup.js` | `src/enforcement/`; ADR-013 | adds `findFeature`; `findStory` unchanged |
| `src/enforcement/cli-outer-loop.js` | `src/enforcement/`; ADR-013 | story-name lookup only |
| `src/web-ui/adapters/artefact-trace.js`, `feature-story-structure.js` | `src/web-ui/` | lookup only |
| `src/web-ui/routes/playback.js`, `journey.js`, `products.js` | `src/web-ui/` | lookup only; slug allowlists and path guards kept |
| `src/web-ui/server.js` | `src/web-ui/` | local-first branch only; wiring verified by T13 to T15 |
| `src/approval-channel/adapters/teams-adapter.js` | `src/approval-channel/` | story lookup only |
| `scripts/generate-status-report.js` | `scripts/` | one added line |
| `tests/check-sarm-s2a-reader-merge.js` (new) | `tests/`; ADR-011 | picked up by `scripts/run-all-tests.js` |
| `tests/check-sarm-s1-reader-merge.js` | `tests/` | register edit only (AC5); the guard's logic and other tests unchanged |
| `tests/check-cat-s1-core-trace-builder.js`, `tests/check-cat-s3-divergence-classification.js`, `tests/check-cat-s4-features-page-integration.js` | `tests/` | added at the implementation review (Decision 14): each used the real phase4 feature as a feature missing from the state file; they now build a temporary root with an empty state file and a copy of that feature's artefact folder under a slug in neither file; assertions unchanged |
| `artefacts/2026-12-23-state-archive-reader-merge/` | bookkeeping | bundled with the build |

**Contract check against the test plan (B1/D1):** every file a test touches is in the contract or only read. The only assertions on files outside it are read-only: T17 (the dashboards and the picker read the active file only, asserting the behaviour the contract keeps), T18 (a source scan of `src/`) and T21 (six files stay identical). The dashboards are not edited, so no CSS or layout AC exists.

**Assumptions:** the trial branch stays on origin for scenarios 4 and 5; the guard's register on master is as at sarm-s1 when this story starts.

**schemaDepends:** []

**Estimated touch points:** Files: the 14 listed above, the three trace tests added at review, plus the plan and review records. Services: none. APIs: none.
