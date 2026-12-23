# Reader inventory: who reads the active pipeline state file, found by search of the whole repository

**Story reference:** artefacts/2026-12-23-state-archive-reader-merge/stories/sarm-s1.md
**Date:** 2026-12-23
**Method:** `git grep` of the file name `pipeline-state` across `tests`, `scripts`, `src`, `bin`, `dashboards` and `.github` (excluding `.github/skills`, `.github/templates`, markdown files, the state file itself and the archive file), then a read of the lines around each hit to see whether the file is read from the local checkout and whether a feature or story is then looked up by slug or id. `bin/` has no hit (the command line tool reaches the file only through `src/enforcement`). The classification of the non-test files was made by reading the code; the test classification was made by reading the lines that build the path and by the failures already observed on the trial branch. Rows marked verify-at-build must be confirmed by running the file against the archive trial branch before the build of sarm-s2 starts, and the full-suite failure list the owner is sending will correct any row.

## Counts

Files that mention the state file by name: **244** (non-test 90, test 154). Of these, **33** are must-change (non-test 19, test 14), split between the two stories as below.

| Class | Non-test files | Test files |
|-------|----------------|-----------|
| must-change (looks a feature or story up in the active file alone) | 19 | 14 (5 known failing, 9 likely) |
| verify-at-build (lookup possible, not yet confirmed) | 2 | 3 |
| decision (owner choice decides whether it changes) | 7 | 0 |
| already-tolerant (uses the archive today) | 1 | 0 |
| tolerant by design or reads the real file without a lookup | 4 | 3 |
| out of scope (connected repositories) | 5 | 0 |
| one-off historic scripts | 8 | 0 |
| not a lookup (name appears in text, paths, configuration or write-side adapters) | 44 | 134 (build their own fixture state in a temporary folder, or mention the name only) |

Story split: the reader list is large (about 33 must-change files), so this is split. **sarm-s1** is the shared loader, the guard test and the five known readers (the production file `src/enforcement/governance-package.js` and the tests `check-kfd1-...`, `check-psh-s1-...`, `check-sri-s1-...` and `check-gpa-sc03-...`; `check-cat-s6-...` is fixed by the `check-sri-s1` change because it only runs that file). **sarm-s2** is every other must-change reader (the rest of the table below, 18 production files and 9 tests), plus the verify-at-build and decision rows once the owner answers. sarm-s2 artefacts are not written yet: the full-suite failure list for the archive trial is still to come and will fix its exact scope.

## Non-test files (90)

| File | Class | Story | Why |
|------|-------|-------|-----|
| `.github/workflows/assurance-gate.yml` | must-change | sarm-s2 | inline story and feature lookups (about five reads); a workflow file, so its own row in the contract |
| `scripts/ci-audit-comment.js` | must-change | sarm-s2 | slug lookup in the state object its caller supplies |
| `scripts/extract-pr-slug.js` | must-change | sarm-s2 | branch name to feature lookup in the state object its caller supplies |
| `scripts/review-server.js` | must-change | sarm-s2b (built) | lookup by slug then WRITE; refuse for archived |
| `scripts/validate-trace.ps1` | must-change | sarm-s2b (built) | same as validate-trace.sh |
| `scripts/validate-trace.sh` | must-change | sarm-s2b (built) | track and stage map built from the active file only: an archived short-track feature folder with no discovery file fails the hard discovery check |
| `src/approval-channel/adapters/teams-adapter.js` | must-change | sarm-s2a (built) | story lookup by id for the approval event |
| `src/enforcement/cli-advance.js` | must-change | sarm-s2b (built) | feature lookup in advance() and in its second helper; it WRITES, so it needs the refuse-or-unarchive decision (owner question 4) |
| `src/enforcement/cli-gate-advance.js` | must-change | sarm-s2b (built) | findInState and the journey-sync marker read; same write question |
| `src/enforcement/cli-init.js` | must-change | sarm-s2b (built) | duplicate-slug check would let an archived feature be created a second time |
| `src/enforcement/cli-outer-loop.js` | must-change | sarm-s2a (built) | story id and slug names lookup (about line 346) for skip decisions |
| `src/enforcement/governance-package.js` | must-change | sarm-s1 | story lookup for the signed-off skip (line about 265); the cause of the gpa-sc03 failure |
| `src/web-ui/adapters/artefact-trace.js` | must-change | sarm-s2a (built) | feature lookup by slug |
| `src/web-ui/adapters/feature-story-structure.js` | must-change | sarm-s2a (built) | feature and story structure by slug |
| `src/web-ui/routes/journey.js` | must-change | sarm-s2a (built) | features list loader (about line 5467) |
| `src/web-ui/routes/journeys.js` | must-change | sarm-s2a (built) | feature picker list (about line 803); owner question 3 |
| `src/web-ui/routes/playback.js` | must-change | sarm-s2a (built) | feature list and feature lookup (two reads) |
| `src/web-ui/routes/products.js` | must-change | sarm-s2a (built) | roadmap cross-reference of registered features (about line 1783) |
| `src/web-ui/server.js` | must-change | sarm-s2a (built) | setFetchPipelineState wiring reads the local file first for the feature list and every connected-repository lookup when run locally (about line 1790) |
| `scripts/confirm-incident-fix.js` | verify-at-build | sarm-s2 | takes the state path and hands it to scripts/lib/incident-handoff.js; confirm whether a story is looked up |
| `src/web-ui/adapters/pipeline-state-writer.js` | verify-at-build | sarm-s2b (built) | writes the local file through advance(); follows the cli-advance decision |
| `dashboards/artefact-content.js` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `dashboards/canvas.html` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `dashboards/pipeline-adapter.js` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `dashboards/pipeline-viz.html` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `dashboards/pipeline.html` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `dashboards/review.html` | decision | sarm-s2a (built) | browser dashboard loads the active file by URL; archived features are not shown (owner question 3) |
| `scripts/generate-status-report.js` | decision | sarm-s2a (built) | a report over all features; whether archived ones appear is owner question 3 |
| `scripts/trace-report.js` | already-tolerant | - | already merges the archive through mergeState |
| `scripts/check-pipeline-state-integrity.js` | tolerant-by-design | - | validates the active file itself; archived features are not rechecked (owner question 6) |
| `scripts/check-source-issue-closure.js` | tolerant-by-design | - | scans all stories for open source issues; archived stories are definition-of-done complete |
| `scripts/detect-programme-candidates.js` | tolerant-by-design | - | scans active features for candidates; archived ones are finished |
| `src/web-ui/routes/features.js` | indirect | - | "not registered" labels come from feature-story-structure.js, which sarm-s2 changes |
| `scripts/fleet-aggregator.js` | out-of-scope | - | fetches other squads files by URL |
| `src/web-ui/adapters/pipeline-state-fetch-adapter.js` | out-of-scope | - | fetches a connected repository file |
| `src/web-ui/adapters/pipeline-state-github-writer.js` | out-of-scope | - | writes a connected repository file |
| `src/web-ui/modules/repo-work.js` | out-of-scope | - | connected repositories through the fetch adapter; does not need the archive (owner question 2) |
| `src/web-ui/modules/signals-aggregator.js` | out-of-scope | - | reads a connected repository checkout through an injected adapter |
| `scripts/advance-psh-branch-complete.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/advance-psh-dod.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/advance-psh-s10-branch-complete.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/advance-psh-verify-completion.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/advance-story-subagent-execution.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/fix-psh-dod-status.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/update-pipeline-state-p4.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `scripts/update-psh-implementation-plan-state.js` | one-off-script | - | historic bookkeeping script for finished work; not a lookup the pipeline uses |
| `.github/governance-gates.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/pipeline-state.schema.json` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/scripts/check-skill-contracts.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `.github/scripts/check-surface-adapter.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `.github/scripts/check-viz-behaviour.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `.github/scripts/run-assurance-gate.js` | not-a-lookup | - | only checks the file is valid JSON |
| `.github/scripts/viz-functions.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `.github/trace-validation.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/workflows/pages.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/workflows/staging-deploy.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/workflows/trace-commit.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `.github/workflows/trace-validation.yml` | not-a-lookup | - | configuration, path filter, install or sync text |
| `scripts/archive-completed-features.js` | not-a-lookup | - | owner of the archive file; defines mergeState |
| `scripts/install.ps1` | not-a-lookup | - | configuration, path filter, install or sync text |
| `scripts/install.sh` | not-a-lookup | - | configuration, path filter, install or sync text |
| `scripts/lib/bookkeeping-paths.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `scripts/lib/branch-complete-freshness.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `scripts/lib/dod-handoff-reconciliation.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `scripts/run-all-tests.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `scripts/sync-from-upstream.ps1` | not-a-lookup | - | configuration, path filter, install or sync text |
| `scripts/sync-from-upstream.sh` | not-a-lookup | - | configuration, path filter, install or sync text |
| `scripts/validate-squad-file.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/approval-channel/index.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/sync/conflict-resolver.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/sync/journey-sync-client.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/sync/reconciliation.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/artefact-fetcher.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/export-data-source.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/journey-store-pg.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/pipeline-state-writer-selector.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/pipeline-status.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/adapters/sync-log.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/modules/journey-store.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/modules/product-rollup.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/modules/roadmap-scan.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/artefact.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/export.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/internal-sync.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/playback-evidence.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/product-repo.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/routes/skills.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/utils/status-board.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/utils/status-export.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |
| `src/web-ui/views/kanban-view.js` | not-a-lookup | - | mentions the file name only (message text, path list, or a write-side or connected-repository adapter) |

## Test files that read the real state file (20 of 154)

| File | Class | Story | Why |
|------|-------|-------|-----|
| `tests/check-kfd1-kanban-card-and-detail-page-cx.js` | must-change (known failing) | sarm-s1 | looks for the feature 2026-04-14-skills-platform-phase3 (about line 67 to 76) |
| `tests/check-psh-s1-schema.js` | must-change (known failing) | sarm-s1 | looks for the story psh-s1 (line 7) |
| `tests/check-sri-s1-story-registration-integrity.js` | must-change (known failing) | sarm-s1 | AC3 checks that 30 story slugs (p3.18, mfc.2 and others) are registered in the real state (line 16) |
| `tests/check-gpa-sc03-cli-validate-ci.js` | must-change (known failing, fixed in governance-package.js) | sarm-s1 | T5 picks the first signed-off story from the active file (line 67); the real cause is the lookup in `governance-package.js`, which falls through to the H1 story-file check |
| `tests/check-cat-s6-regression-verification.js` | must-change (known failing, no edit of its own) | sarm-s1 | runs `check-sri-s1-...` as one of its files; passes when that one passes |
| `tests/check-gpa-sc05-skills-init.js` | must-change (likely) | sarm-s2 | reads the real state at line 183 to compare |
| `tests/check-bfl-s2-real-ci-failures.js` | must-change (likely) | sarm-s2 | reads the real state at line 67 |
| `tests/check-p4-enf-decision.js` | must-change (likely) | sarm-s2 | reads the real state for phase 4 features (line 48) |
| `tests/check-p4-spike-a.js` | must-change (likely) | sarm-s2 | reads the real state (lines 160, 180) |
| `tests/check-p4-spike-b1.js` | must-change (likely) | sarm-s2 | same pattern as spike a |
| `tests/check-p4-spike-b2.js` | must-change (likely) | sarm-s2 | same pattern as spike a |
| `tests/check-p4-spike-c.js` | must-change (likely) | sarm-s2 | same pattern as spike a |
| `tests/check-p4-spike-d.js` | must-change (likely) | sarm-s2 | same pattern as spike a |
| `tests/e2e/fpd-s1-walkthrough-capture.spec.js` | must-change (likely) | sarm-s2 | finds the feature 2026-10-07-feature-playback-demo-... in the real state; a browser test, not in the unit chain |
| `tests/check-enfr-s1-journey-merge-nfr-coverage.js` | verify-at-build | sarm-s2 | copies the real state into a temporary folder (line 57); fails only if it then looks up an archived feature |
| `tests/check-ilce-s4-dod-handoff-reconciliation.js` | verify-at-build | sarm-s2 | runs the reconciliation over every real story (line 232); archived stories are complete so it may pass unchanged |
| `tests/check-gac-s22-state-integrity-gatechecks.js` | verify-at-build | sarm-s2 | reads the real state at line 149 for its own checks and asserts the file is unchanged |
| `tests/check-gac-s10c1b-cli-thresholds.js` | tolerant (no lookup) | - | hashes or compares the real file before and after a run; also loads it at line 462 for a copy |
| `tests/check-gac-s10c2-web-modes.js` | tolerant (no lookup) | - | byte comparison before and after a run |
| `tests/check-detect-programme-candidates.js` | tolerant (no lookup) | - | scans the real state for candidates; archived are finished |

The other 134 test files that name the state file build their own state in a temporary folder or mention the name only; the guard test (AC4 of sarm-s1) is what keeps that list honest after this story.
