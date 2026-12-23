# Contract Proposal: Every remaining reader and writer of the pipeline state file handles archived features correctly (sarm-s2)

**What will be built:** `findFeature` added to `src/enforcement/state-archive-lookup.js`; the readers of group 2, the commands of group 3, the scripts and CI of group 4 (including the new script `scripts/ci-state-lookup.js`), the integrity script archive check, the report line, the converted tests and the register edit in `tests/check-sarm-s1-reader-merge.js`, and a new test file `tests/check-sarm-s2-reader-merge.js`, as described in the story. The implementation plan and review records for the story under its artefact folder.

**What will NOT be built:** no edit to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js` or `scripts/lib/pipeline-state-loader.js`; no change to `src/web-ui/modules/repo-work.js` or any other connected-repository reader; no change to the six `dashboards/` files, the feature picker in `src/web-ui/routes/journeys.js` or the body of `scripts/generate-status-report.js` beyond the one archived-count line (they stay active-only by the owner's decision); no restore tool; no archive of further features; no assertion removed or loosened in an edited test; no edit to the guard's logic or its other tests. No file under `src/` may require a file under `scripts/`.

**How each AC will be verified:** the test plan's table, then the verification script by hand (scenarios 4 to 9 need the scratch worktree of the trial branch or a scratch copy).

**Platform change policy rows (governed paths change by pull request only, with the owner's review):**

| Path | Governed by | Note |
|------|-------------|------|
| `src/enforcement/state-archive-lookup.js` | `src/enforcement/`; ADR-013 | adds `findFeature`; `findStory` unchanged |
| `src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-init.js`, `cli-outer-loop.js` | `src/enforcement/`; ADR-013 | refusal (first three) and lookup (last); exit codes per existing convention |
| `src/web-ui/adapters/artefact-trace.js`, `feature-story-structure.js`, `pipeline-state-writer.js` | `src/web-ui/` | lookup / refusal only |
| `src/web-ui/routes/playback.js`, `journey.js`, `products.js` | `src/web-ui/` | lookup only; slug allowlists and path guards kept |
| `src/web-ui/server.js` | `src/web-ui/` | local-first branch only; wiring verified by T13 to T15 |
| `src/approval-channel/adapters/teams-adapter.js` | `src/approval-channel/` | story lookup only |
| `scripts/ci-state-lookup.js` (new) | `scripts/`; ADR-011 | read-only; used by the workflow |
| `scripts/validate-trace.sh`, `scripts/validate-trace.ps1` | `scripts/` | track map from the merged view |
| `scripts/ci-audit-comment.js`, `scripts/extract-pr-slug.js` | `scripts/` | only if a test shows a change is needed (their callers pass the merged object) |
| `scripts/review-server.js` | `scripts/` | refusal |
| `scripts/check-pipeline-state-integrity.js` | `scripts/` | archive file validated once |
| `scripts/generate-status-report.js` | `scripts/` | one added line |
| `scripts/confirm-incident-fix.js` | `scripts/` | change only if it looks a story up (verify at build) |
| `.github/workflows/assurance-gate.yml` | policy-governed (ADR-009, ADR-010) | HELD until owner question 8 is answered; its row is not signed until then |
| `tests/check-sarm-s2-reader-merge.js` (new) | `tests/`; ADR-011 | picked up by `scripts/run-all-tests.js` |
| `tests/check-sarm-s1-reader-merge.js` | `tests/` | register edit only |
| `tests/check-gpa-sc05-skills-init.js`, `check-bfl-s2-real-ci-failures.js`, `check-p4-enf-decision.js`, `check-p4-spike-a.js`, `-b1`, `-b2`, `-c`, `-d`, `tests/e2e/fpd-s1-walkthrough-capture.spec.js` | `tests/` | lookup lines only |
| `tests/check-enfr-s1-journey-merge-nfr-coverage.js`, `check-ilce-s4-dod-handoff-reconciliation.js`, `check-gac-s22-state-integrity-gatechecks.js`, `check-detect-programme-candidates.js` (and `scripts/detect-programme-candidates.js`) | `tests/`, `scripts/` | change only where the trial run shows a failure |
| `artefacts/2026-12-23-state-archive-reader-merge/` | bookkeeping | bundled with the build |

**Contract check against the test plan (B1/D1):** every file a test touches is in the contract or only read. No file under "will NOT be built" has an assertion against it other than the read-only byte comparison of T44 (an assertion that it stays unchanged) and T37 and T38 (source and register assertions that the dashboards, the picker and the report body read the active file only, which assert behaviour the contract keeps, not an edit). The dashboards are not touched, so no CSS or layout AC exists.

**Assumptions:** owner question 8 is answered before the workflow row is built; the trial branch stays on origin for scenarios 4 to 6; the guard's register is the authoritative scope (a file the trial run shows failing that is not in this contract is reported, not edited).

**schemaDepends:** []

**Estimated touch points:** Files: about 40 listed above plus the plan and review records. Services: none. APIs: none.
