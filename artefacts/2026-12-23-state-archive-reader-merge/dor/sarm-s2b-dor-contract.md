# Contract Proposal: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (sarm-s2b)

**What will be built:** refusals in `src/enforcement/cli-advance.js`, `cli-gate-advance.js` and `cli-init.js`, in `src/web-ui/adapters/pipeline-state-writer.js` and in `scripts/review-server.js`; the one-time archive validation in `scripts/check-pipeline-state-integrity.js`; the merged track map in `scripts/validate-trace.sh` and `scripts/validate-trace.ps1`; the register edit in `tests/check-sarm-s1-reader-merge.js`; a new test file `tests/check-sarm-s2b-reader-merge.js`; the plan and review records under the artefact folder.

**What will NOT be built:** no edit to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js` or `scripts/lib/pipeline-state-loader.js`; no restore tool; no change to the `src/` readers and lists of sarm-s2a, nor to the CI script, the assurance gate workflow or the converted tests of sarm-s2c; no change to the other trace checks; no per-story count recheck of archived stories. `src/` files may not require anything under `scripts/`.

**How each AC will be verified:** the test plan's table, then the verification script by hand (scenarios 3 to 6 need a scratch worktree of the trial branch).

**Platform change policy rows (governed paths change by pull request only, with the owner's review):**

| Path | Governed by | Note |
|------|-------------|------|
| `src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-init.js` | `src/enforcement/`; ADR-013 | refusal; exit codes 8, 8, 2; existing behaviour for active features unchanged |
| `src/web-ui/adapters/pipeline-state-writer.js` | `src/web-ui/` | refusal |
| `scripts/review-server.js` | `scripts/` | refusal with a 4xx status |
| `scripts/check-pipeline-state-integrity.js` | `scripts/` | archive validated once |
| `scripts/validate-trace.sh`, `scripts/validate-trace.ps1` | `scripts/` | track map from the merged view |
| `tests/check-sarm-s2b-reader-merge.js` (new) | `tests/`; ADR-011 | picked up by `scripts/run-all-tests.js` |
| `tests/check-sarm-s1-reader-merge.js` | `tests/` | register edit only (AC5); includes the guard's minimum count of inventory rows still marked `sarm-s2` (20, with 23 remaining after sarm-s2a), which must be lowered or derived as rows are re-marked as built, so the guard does not fail on its own floor (sarm-s2a review finding L2) |
| `artefacts/2026-12-23-state-archive-reader-merge/` | bookkeeping | bundled with the build |

**Contract check against the test plan (B1/D1):** every file a test touches is in the contract or only read; the only assertion on an excluded file is the read-only identical-to-master comparison of five files in T19. The existing tests of the edited commands and scripts are re-run, not edited.

**Assumptions:** sarm-s2a is merged first (it provides `findFeature`); the trial branch stays on origin for scenarios 3 to 6.

**schemaDepends:** []

**Estimated touch points:** Files: the 10 listed above plus the plan and review records. Services: none. APIs: none.
