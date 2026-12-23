## Story: The assurance gate and the remaining tests find archived features, and the guard register is empty (state archive reader merge, part 2c)

**Story ID:** sarm-s2c
**Track:** short
**Feature folder:** artefacts/2026-12-23-state-archive-reader-merge/ (sarm is short for state archive reader merge)
**Build order:** sarm-s1 (merged), sarm-s2a, sarm-s2b, then this story. Last of three stories cut from the original sarm-s2 (owner answers, 2026-12-23: question 9 "Split in three (Recommended)"; question 8 "Small script, separate PR (Recommended)"). It needs sarm-s2a merged (the `findFeature` helper and the first part of the register burn-down) and sarm-s2b merged (the second part). Its pull request is its own: the workflow change is not bundled with sarm-s2a or sarm-s2b.

## User Story

As a **platform owner**,
I want to **have the assurance gate workflow and its helper scripts, and every remaining test that reads the real state file, find archived features through one small script and the shared loader**,
So that **the required assurance check and the full test suite stay green once the remaining finished features are archived out of `.github/pipeline-state.json`, and the guard test has no pending reader left**.

## Benefit Linkage

**Metric moved:** the same metric as sarm-s1 and sarm-s2a: tests and tools that fail with "feature not found", "story not found" or "story artefact not found" after features are moved to the archive file, here including a required CI check. The guard register held 39 `known-pending` files when sarm-s2 was written; sarm-s2a clears 16 (8 converted, 8 reclassified) and sarm-s2b clears 7, so this story clears the last 16 (listed in AC4). Target after this story: the register has no `known-pending` entry, measured by the guard and by the full suite on the trial branch (`chore/archive-completed-features-2026-12-23`) with all three stories applied.
**How:** one small script, `scripts/ci-state-lookup.js`, built on `scripts/lib/pipeline-state-loader.js`, replaces the five inline state reads in `.github/workflows/assurance-gate.yml`; the remaining tests go through the loader for their lookups.

## Owner decisions this story applies

Question 8: "Small script, separate PR (Recommended)": `scripts/ci-state-lookup.js` built on the loader, each of the five workflow steps calls it, no other workflow change, owner review as for a policy-governed file, and the assurance gate check must run green on the pull request; the workflow change ships with this story in its own pull request. The earlier "held" status of the workflow acceptance criterion is released by that answer. Question 9: the split into three stories.

## What changes (the exact file list is in the DoR contract)

1. **New script:** `scripts/ci-state-lookup.js` (read-only) with three lookups used by the workflow today: the regulated flag for a slug, the branch name to feature slug (using `extractFeatureSlugFromBranchName` from `scripts/extract-pr-slug.js`), and the stories of a slug; plus the auto-resolve choice of the most recent in-progress feature and the failure-path read (the five places in the workflow).
2. **Workflow:** `.github/workflows/assurance-gate.yml` replaces its five inline reads of `.github/pipeline-state.json` (lines about 35, 129, 138, 170 and 231) with calls to the script. No other step, trigger, permission or the two-workflow pattern changes.
3. **Helper scripts:** `scripts/ci-audit-comment.js` and `scripts/extract-pr-slug.js` take a state object from their caller, which now passes the merged view; they change only if a test shows a difference, otherwise they are registered `tolerant` (state supplied by the caller). `scripts/confirm-incident-fix.js` is checked and changed only if it looks a story up by id.
4. **Tests:** `tests/check-gpa-sc05-skills-init.js`, `check-bfl-s2-real-ci-failures.js`, `check-p4-enf-decision.js`, `check-p4-spike-a.js`, `-b1`, `-b2`, `-c`, `-d`, and `tests/e2e/fpd-s1-walkthrough-capture.spec.js` go through the loader for their lookups; `check-enfr-s1-journey-merge-nfr-coverage.js`, `check-ilce-s4-dod-handoff-reconciliation.js`, `check-gac-s22-state-integrity-gatechecks.js` and `check-detect-programme-candidates.js` (with `scripts/detect-programme-candidates.js`) change only where the trial run shows a failure.
5. **Guard register:** `tests/check-sarm-s1-reader-merge.js` is edited only in its register, leaving no `known-pending` entry (AC4).

## Architecture Constraints

- ADR-012 (platform-agnostic) and the CommonJS guardrail: plain Node, no new dependency; the script is portable across CI hosts. ADR-013: nothing under `src/` is touched by this story.
- ADR-011 (artefact-first): this story and its folder are the chain for the new script and the new test file; the workflow is infrastructure and has its own contract row.
- ADR-009 and ADR-010 (evaluation and write-back workflows have separate triggers and permission scopes; CI audit records are persisted post-merge): the workflow keeps its read-only evaluation role, its `pull_request` trigger and its permissions; the script only reads.
- ADR-002 (gates use evidence fields) and ADR-003 (schema-first): the gate judges the same fields as before; no field is added; nothing is written to the state or archive files.
- ADR-008 (the definition of ready contract is binding at pre-merge): every file is listed in the contract; the verify-at-build tests and `confirm-incident-fix.js` are in scope only when the trial run shows a failure.
- Platform change policy in `CLAUDE.md`: `scripts/` and workflow files change by pull request only, with the owner's review; the workflow is treated as policy-governed (owner answer to question 8).
- Constraint: workflow step inputs are passed through environment variables, not interpolated into script text; the existing `env:` blocks of the workflow are kept as they are and the new calls follow the same pattern.
- Constraint: tests that read committed files tolerate CRLF line endings and never freeze a copy of a file other stories edit.
- Public repository: wording in code, messages and artefacts stays neutral.

## Dependencies

- **Upstream:** sarm-s1 (merged), sarm-s2a and sarm-s2b (both merged first).
- **Decisions:** `decisions.md` (Decisions 6 to 11), `reference/owner-questions.md`.
- **Downstream:** merging the archive of the further features (about 130) on master, which must wait for this story.

## Acceptance Criteria

**AC1:** Given the new script `scripts/ci-state-lookup.js`, When it is called for the lookups the assurance gate performs (the regulated flag for a slug, the branch name to feature slug, the most recent in-progress feature, and the stories of a slug) on a temporary root, Then it returns the same results as the inline code in master's workflow does for an active feature, returns them for an archived feature too, and exits 0 with an empty result when the slug is unknown, the archive is absent or the archive is damaged; and it writes neither state file; and `scripts/ci-audit-comment.js` and `scripts/extract-pr-slug.js` give the same output for the merged object as for an equivalent active-only object.

**AC2:** Given `.github/workflows/assurance-gate.yml`, When it is read after the change, Then none of its five inline reads of `.github/pipeline-state.json` remains and each of those steps calls `scripts/ci-state-lookup.js`; a line-level comparison with master shows changes only in those steps (triggers, permissions, `env:` blocks and every other step unchanged); the YAML parses; and on the pull request the assurance gate check runs and is green.

**AC3:** Given the tests `check-gpa-sc05`, `check-bfl-s2`, `check-p4-enf-decision`, `check-p4-spike-a`, `-b1`, `-b2`, `-c`, `-d` and the end-to-end spec `fpd-s1-walkthrough-capture.spec.js`, plus those of `check-enfr-s1-...`, `check-ilce-s4-...`, `check-gac-s22-...` and `check-detect-programme-candidates.js` that fail on the trial branch's files, When each is run on today's master files and on the trial branch's state and archive files placed in a scratch copy, Then each passes in both cases, every assertion it had is kept, and one that already passed on the trial files is left unedited.

**AC4:** Given the guard test `tests/check-sarm-s1-reader-merge.js`, When it runs after this story, Then its register and its unscanned list hold no `known-pending` entry: the following sixteen are no longer pending, each converted (and no longer flagged) or registered with a class and reason: `.github/workflows/assurance-gate.yml`, `scripts/ci-audit-comment.js`, `scripts/extract-pr-slug.js`, `scripts/confirm-incident-fix.js`, `tests/check-gpa-sc05-skills-init.js`, `tests/check-bfl-s2-real-ci-failures.js`, `tests/check-p4-enf-decision.js`, `tests/check-p4-spike-a.js`, `-b1`, `-b2`, `-c`, `-d`, `tests/check-ilce-s4-dod-handoff-reconciliation.js`, `tests/check-gac-s22-state-integrity-gatechecks.js`, `tests/check-enfr-s1-journey-merge-nfr-coverage.js` and `tests/e2e/fpd-s1-walkthrough-capture.spec.js`; the guard's other tests (loader, planted files, stale entries) still pass and no stale entry remains.

**AC5:** Given the repository after the change, When `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js`, `scripts/lib/pipeline-state-loader.js` and `src/web-ui/modules/repo-work.js` are compared with master, Then they are byte-identical; and `.github/workflows/` differs from master only in `assurance-gate.yml`.

**AC6:** Given the new test file `tests/check-sarm-s2c-reader-merge.js`, When `npm test` runs, Then `scripts/run-all-tests.js` picks it up, it passes, and it finishes in under 30 seconds on its own; the guard and the edited existing tests still pass.

## Out of Scope

- The `src/` readers and lists (sarm-s2a); the state-changing commands, the integrity script and trace validation (sarm-s2b).
- Any other change to the assurance gate workflow (permissions, triggers, the audit record pattern), and any other workflow.
- `src/web-ui/modules/repo-work.js`, a restore tool, and any edit to the state or archive files.
- Archiving the further features, which is a separate step after this story merges.

## NFRs

- **Security:** the script joins fixed relative paths to the working directory it runs in; values from the pull request (branch name, body) reach it only as arguments or environment variables, never inside script text; it writes nothing. The workflow's permissions are unchanged.
- **Performance:** the script reads the archive file only when the active lookup misses; the new test file finishes in under 30 seconds.
- **Compatibility:** on today's master the workflow resolves the same slug, regulated flag and stories as before.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable; the exact list of tests that need an edit is fixed by the trial run (AC3), and the guard register is the authoritative scope.
