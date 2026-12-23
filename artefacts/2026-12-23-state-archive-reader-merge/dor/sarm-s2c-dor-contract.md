# Contract Proposal: The assurance gate and the remaining tests find archived features, and the guard register is empty (sarm-s2c)

**What will be built:** a new script `scripts/ci-state-lookup.js`; the five state-reading steps of `.github/workflows/assurance-gate.yml` changed to call it; the lookups of the converted tests of AC3; the register edit in `tests/check-sarm-s1-reader-merge.js` that leaves no `known-pending` entry; a new test file `tests/check-sarm-s2c-reader-merge.js`; the plan and review records under the artefact folder.

**What will NOT be built:** no edit to `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js` or `scripts/lib/pipeline-state-loader.js`; no change to any step, trigger, permission or `env:` block of the workflow other than the five reads; no change to any other workflow; no change to `src/` (sarm-s2a and sarm-s2b) or to `src/web-ui/modules/repo-work.js`; no assertion removed or loosened in an edited test; no archive of further features.

**How each AC will be verified:** the test plan's table, then the verification script by hand (scenarios 4 to 6 need a scratch worktree of the trial branch, and scenario 5 the green assurance check on the pull request).

**Platform change policy rows (governed paths change by pull request only, with the owner's review):**

| Path | Governed by | Note |
|------|-------------|------|
| `.github/workflows/assurance-gate.yml` | policy-governed; ADR-009, ADR-010 | owner decision on question 8: its own pull request, owner review, assurance check green on that pull request; five steps change and nothing else |
| `scripts/ci-state-lookup.js` (new) | `scripts/`; ADR-011 | read-only; built on `scripts/lib/pipeline-state-loader.js` |
| `scripts/ci-audit-comment.js`, `scripts/extract-pr-slug.js` | `scripts/` | change only if a test shows a difference; otherwise registered `tolerant` |
| `scripts/confirm-incident-fix.js` | `scripts/` | change only if it looks a story up by id |
| `tests/check-gpa-sc05-skills-init.js`, `check-bfl-s2-real-ci-failures.js`, `check-p4-enf-decision.js`, `check-p4-spike-a.js`, `-b1`, `-b2`, `-c`, `-d`, `tests/e2e/fpd-s1-walkthrough-capture.spec.js` | `tests/` | lookup lines only |
| `tests/check-enfr-s1-journey-merge-nfr-coverage.js`, `check-ilce-s4-dod-handoff-reconciliation.js`, `check-gac-s22-state-integrity-gatechecks.js`, `check-detect-programme-candidates.js` (and `scripts/detect-programme-candidates.js`) | `tests/`, `scripts/` | change only where the trial run shows a failure |
| `tests/check-sarm-s2c-reader-merge.js` (new) | `tests/`; ADR-011 | picked up by `scripts/run-all-tests.js` |
| `tests/check-sarm-s1-reader-merge.js` | `tests/` | register edit only (AC4); includes the guard's minimum count of inventory rows still marked `sarm-s2` (20, with 23 remaining after sarm-s2a), which must be lowered or derived as rows are re-marked as built, so the guard does not fail on its own floor (sarm-s2a review finding L2) |
| `artefacts/2026-12-23-state-archive-reader-merge/` | bookkeeping | bundled with the build |

**Contract check against the test plan (B1/D1):** every file a test touches is in the contract or only read; the only assertions on excluded files are the read-only comparisons of T19 and T20 (six files identical, `.github/workflows` otherwise unchanged) and the reads of master's workflow in T8 and T11. No file is excluded that a test needs to change.

**Assumptions:** sarm-s2a and sarm-s2b are merged first; the owner answers (question 8: "Small script, separate PR (Recommended)") stand; the trial branch stays on origin for scenario 4.

**schemaDepends:** []

**Estimated touch points:** Files: about 17 listed above (the converted tests are conditional) plus the plan and review records. Services: none. APIs: none.
