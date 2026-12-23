# Contract Proposal: Every reader of the pipeline state file sees archived features and stories as well (sarm-s1)

**What will be built:** a new module `scripts/lib/pipeline-state-loader.js` exporting `loadActive`, `loadMerged`, `findFeature` and `findStory` as described in the story, requiring `mergeState` from `scripts/archive-completed-features.js` and never writing. The five known readers changed to use it for their lookup only: `src/enforcement/governance-package.js` (the story lookup in `checkHGates`), `tests/check-kfd1-kanban-card-and-detail-page-cx.js`, `tests/check-psh-s1-schema.js`, `tests/check-sri-s1-story-registration-integrity.js` and `tests/check-gpa-sc03-cli-validate-ci.js` (T5 only). A new test file `tests/check-sarm-s1-reader-merge.js` holding the loader tests, the guard (with its register of the readers in `reference/reader-inventory.md`) and the planted-file tests. The implementation plan and review records for the story under its artefact folder.

**What will NOT be built:** no edit to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json` or `scripts/archive-completed-features.js` (its selection rule and `mergeState` are unchanged and reused); no change to `src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-outer-loop.js` or `cli-init.js`, to any file under `src/web-ui/`, to `scripts/validate-trace.sh` or `.ps1`, to any workflow, dashboard or other test (all sarm-s2); no change to `src/web-ui/modules/repo-work.js`; no assertion in the four edited tests removed or loosened; no archive of further features. `tests/check-cat-s6-regression-verification.js` is not edited.

**How each AC will be verified:** as the test plan's table, then the verification script by hand (scenarios 3 to 5 need the trial branch in a scratch worktree).

**Platform change policy rows (governed paths change by pull request only, with the owner's review):**

| Path | Governed by | Note |
|------|-------------|------|
| `scripts/lib/pipeline-state-loader.js` (new) | `scripts/` is under the platform change policy | pull request only |
| `src/enforcement/governance-package.js` | `src/enforcement/` change by pull request; also ADR-013 (shared governance package) | one lookup changes; exported function names and results unchanged |
| `tests/check-sarm-s1-reader-merge.js` (new) | a new governance check under `tests/` needs this story chain (ADR-011) | picked up by `scripts/run-all-tests.js` with no other edit |
| the four existing tests above | `tests/` | lookup lines only |
| `artefacts/2026-12-23-state-archive-reader-merge/` | bookkeeping | no pull request needed on its own, bundled with the build |

No workflow file (`.github/workflows/`) is touched by sarm-s1; the assurance gate workflow has its own row in sarm-s2.

**Contract check against the test plan (B1/D1):** every file a test touches is in the contract or only read (the archive script, the state files, the schema, `scripts/run-all-tests.js`). No file named in "will NOT be built" has an assertion against it except the read-only byte comparison of the three unchanged files in T15, which is an assertion that they stay unchanged, not a change to them.

**Assumptions:** the owner answers the questions in `reference/owner-questions.md` with the recommendations (none of them changes sarm-s1); the trial branch stays on origin for scenario 4; `mergeState`'s behaviour on the three archive shapes stays as on the build date (T3 to T5 read it live, and a failure there means the merge rule moved and the loader tests must be revisited).

**schemaDepends:** []

**Estimated touch points:** Files: scripts/lib/pipeline-state-loader.js, src/enforcement/governance-package.js, tests/check-kfd1-kanban-card-and-detail-page-cx.js, tests/check-psh-s1-schema.js, tests/check-sri-s1-story-registration-integrity.js, tests/check-gpa-sc03-cli-validate-ci.js, tests/check-sarm-s1-reader-merge.js, plus the plan and review records under artefacts/2026-12-23-state-archive-reader-merge/. Services: none. APIs: none.

**Contract addition (2026-12-23, after the implementation review finding H1, decided under the owner's standing delegation for mechanical contract additions; open to the owner's review at the pull request):**

| Path | Governed by | Note |
|------|-------------|------|
| `src/enforcement/state-archive-lookup.js` (new) | `src/enforcement/` change by pull request; ADR-013 (shared governance package) | self-contained story lookup (active first, archive on a miss) so the enforcement package does not depend on the scripts folder; see decisions.md, Decision 5 |

`src/enforcement/governance-package.js` now requires `./state-archive-lookup` instead of the scripts loader. `tests/check-gac-s10c3b-ci-report.js` is not edited. The loader `scripts/lib/pipeline-state-loader.js` also gains a guard so an archive holding a bad entry is a miss.
