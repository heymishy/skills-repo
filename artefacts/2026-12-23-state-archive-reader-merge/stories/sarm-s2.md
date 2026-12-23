## Story: Every remaining reader and writer of the pipeline state file handles archived features correctly (state archive reader merge, part 2)

**Story ID:** sarm-s2
**Track:** short
**Feature folder:** artefacts/2026-12-23-state-archive-reader-merge/ (sarm is short for state archive reader merge)

## User Story

As a **platform owner**,
I want to **have every remaining tool, web page, test and CI step that looks up a feature or story in `.github/pipeline-state.json` find archived features and stories too (or deliberately hide them), and every command that changes the state refuse, with a clear message, to act on an archived feature**,
So that **the rest of the completed features can be archived out of the active file, taking it under 1 MB, without any test, page, workflow or command failing or silently re-creating an archived feature**.

## Benefit Linkage

**Metric moved:** the same metric as sarm-s1: tests and tools that fail with "feature not found", "story not found" or "story artefact not found" after features are moved to the archive file, plus a second count that sarm-s1 could not reach: commands that change the state file and would act wrongly on an archived feature (create it a second time, or add a story to its active copy). Today the first count is the readers on the guard's `known-pending` register in `tests/check-sarm-s1-reader-merge.js` (39 files at the date of writing: 13 production files and 10 tests the guard scans, plus 16 files it cannot scan, namely the shell and PowerShell scripts, the workflow, the six dashboard files and others); the target is an empty `known-pending` register, measured by running the full suite on the trial branch (`chore/archive-completed-features-2026-12-23`) with these changes applied.
**How:** production code under `src/` uses the self-contained lookup `src/enforcement/state-archive-lookup.js` (extended here with `findFeature`), because the deployed image copies `src/` only and has no `scripts/` folder (see `decisions.md`, Decision 6); scripts and tests use `scripts/lib/pipeline-state-loader.js` from sarm-s1; the state-changing commands refuse on an archived feature; the integrity script validates the archive file once; and the guard's register is reduced to nothing pending.

## Scope, taken from the owner's decisions

Recorded in `reference/owner-questions.md` and the sarm-s1 definition of ready sign-off: the archive file is read lazily, only when a lookup misses; archived features are hidden from boards and lists of active work but resolvable by slug; `advance`, `gate-advance` and `init` refuse on an archived feature and never silently un-archive; trace validation uses the merged view and the integrity script validates the archive file. Owner question 8 (how the assurance gate workflow is changed) is open: the workflow row of this story is held until it is answered (see `reference/owner-questions.md`).

## What changes, by group (the exact file list is in the DoR contract)

1. **Lookup helper (src):** `src/enforcement/state-archive-lookup.js` gains `findFeature(repoRoot, slugOrId)` returning `{ feature, archived }` or `null`, same rules as `findStory` (active first, archive read only on a miss, a bad archive is a miss, nothing written).
2. **Readers that must resolve an archived feature by slug (src):** `src/web-ui/adapters/artefact-trace.js`, `src/web-ui/adapters/feature-story-structure.js`, `src/web-ui/routes/playback.js` (the feature lookup and the discovery and benefit-metric read; its feature list stays active-only), `src/web-ui/routes/journey.js` (slug allowlist at about line 5816 and the backfill at about line 5582; its non-terminal feature list stays active-only), `src/web-ui/routes/products.js` (the roadmap cross-reference at about line 1783), `src/approval-channel/adapters/teams-adapter.js` (story by id, about line 121), `src/enforcement/cli-outer-loop.js` (story id and slug names, about line 346), and the local-first branch in `src/web-ui/server.js` (about line 1790).
3. **State-changing commands (src):** `src/enforcement/cli-advance.js`, `cli-gate-advance.js` and `cli-init.js` refuse on an archived feature, and `src/web-ui/adapters/pipeline-state-writer.js` and `scripts/review-server.js` (which write through or beside them) do the same.
4. **Scripts and CI:** `scripts/validate-trace.sh` and `scripts/validate-trace.ps1` build their track map from the merged view; `scripts/ci-audit-comment.js` and `scripts/extract-pr-slug.js` take a state object from their caller, so their callers (the assurance gate workflow, through one small new script `scripts/ci-state-lookup.js` that uses the loader) pass the merged one; `.github/workflows/assurance-gate.yml` calls that script instead of its five inline lookups (held until owner question 8 is answered); `scripts/confirm-incident-fix.js` is checked and changed only if it looks a story up by id (verify at build).
5. **Integrity:** `scripts/check-pipeline-state-integrity.js` validates `.github/pipeline-state-archive.json` once.
6. **Hidden from lists, by the owner's decision (no behaviour change, recorded in the register):** the six `dashboards/` files, `src/web-ui/routes/journeys.js` (the feature picker) and the body of `scripts/generate-status-report.js` keep reading the active file; the report gains one line giving the number of archived features.
7. **Tests:** `tests/check-gpa-sc05-skills-init.js`, `tests/check-bfl-s2-real-ci-failures.js`, `tests/check-p4-enf-decision.js`, `tests/check-p4-spike-a.js`, `-b1`, `-b2`, `-c`, `-d`, `tests/e2e/fpd-s1-walkthrough-capture.spec.js`, and the three verify-at-build tests (`check-enfr-s1-journey-merge-nfr-coverage.js`, `check-ilce-s4-dod-handoff-reconciliation.js`, `check-gac-s22-state-integrity-gatechecks.js`) go through the loader for their lookups (changed only where the trial run shows they need it); `tests/check-detect-programme-candidates.js` and `scripts/detect-programme-candidates.js` are classified `tolerant` already and stay unchanged unless the trial run shows a failure.
8. **Guard:** `tests/check-sarm-s1-reader-merge.js` is edited only in its register: each converted file moves out of `known-pending`, each deliberately hidden reader becomes `tolerant` with the owner decision as its reason; the guard's logic and its other tests are unchanged.

## Architecture Constraints

- ADR-012 (platform-agnostic) and the CommonJS guardrail: plain Node, no new dependency. ADR-013 (shared governance package): `src/enforcement/` stays self-contained; nothing under `src/` may require `scripts/` (the deployed image copies `src/` only; a past hotfix, noted in `src/web-ui/routes/playback.js`, fixed exactly that), so `src/` readers use `src/enforcement/state-archive-lookup.js`, not the scripts loader.
- ADR-011 (artefact-first): this story and its folder are the chain for the new script `scripts/ci-state-lookup.js`, the new test file and the change to the archive-aware behaviour of the state-changing commands.
- ADR-003 (schema-first): no field is added to the state file or the schema; the transient `archived: true` marker is never written back, and a refused command writes nothing.
- ADR-002 (gates use evidence fields): the refusal and the merged view change only where a feature or story is looked up, not what any gate or check judges.
- ADR-008 (the definition of ready contract is binding at pre-merge): every file in the story is listed in the contract; the build stops and reports rather than touching another, and the three verify-at-build tests and `confirm-incident-fix.js` are listed so that touching them is in scope only when the trial run shows a failure.
- ADR-009 and ADR-010 (workflow permission scopes; CI audit records persisted post-merge): the assurance gate keeps its read-only evaluation role and its permissions; the new script only reads.
- Platform change policy in `CLAUDE.md`: `scripts/`, `src/enforcement/` and workflow files change by pull request only. `skills advance` harness rule: no state file is edited by hand by this story; the orchestrator applies bookkeeping after the merge.
- Constraint: refusal exit codes follow each command's existing convention (exit 8 for `advance` and `gate-advance`, exit 2 for `init`'s existing duplicate-slug code), with the message `feature <slug> is archived; its record lives in .github/pipeline-state-archive.json; restore it before changing it`. A restore tool is not part of this story.
- Constraint: tests that read committed files tolerate CRLF line endings and never freeze a copy of a file other stories edit.
- Public repository: wording in code, messages and artefacts stays neutral.

## Dependencies

- **Upstream:** sarm-s1 (merged: the loader, `state-archive-lookup.js`, the guard).
- **Decisions:** `decisions.md` (Decisions 1 to 9), `reference/reader-inventory.md`, `reference/owner-questions.md`.
- **Downstream:** merging the archive of the further features (about 130), which must wait for this story.

## Acceptance Criteria

**AC1:** Given a root whose active file holds feature F1 and whose archive file holds feature F2 (fully archived) and a feature F3 that is also active with some stories only in the archive (both partial formats, `completedStories` and `stories`), When `findFeature` from `src/enforcement/state-archive-lookup.js` is called for each, Then F1 is returned with `archived: false` without the archive file being read, F2 with `archived: true`, F3 as the merged feature, an unknown slug returns `null`, a missing, empty or malformed archive is a miss and not an error, neither file changes, and the result equals that of `findFeature` in `scripts/lib/pipeline-state-loader.js` for every one of these inputs (a parity test).

**AC2:** Given an archived feature (only in the archive file) with a slug, When each of `artefact-trace.js`, `feature-story-structure.js`, the playback feature lookup, the journey slug allowlist and backfill, the products roadmap cross-reference, the `teams-adapter.js` story lookup and the `cli-outer-loop.js` story-name lookup is run against a temporary root, Then each resolves it exactly as it would a feature in the active file (same output for the same data), and for a slug in neither file each behaves as before (its existing not-found result).

**AC3:** Given the same temporary root, When the local-first branch of `setFetchPipelineState` in `src/web-ui/server.js` is exercised (through the wiring, with the real function and not a stub) for a feature in the active file and one only in the archive, Then both are resolvable by slug through what it returns; a feature list built from it shows the active feature and not the archived one; and when the local file is absent or unparsable it falls back to the remote fetch exactly as before.

**AC4:** Given a feature that exists only in the archive file, When `node bin/skills advance <slug> <story> field=value`, `node bin/skills gate-advance <slug> <story> <gate> <artefact>` (called as `advance` and `gateAdvance` in the tests) and `init` with that slug are each run, Then each refuses with the message in the Architecture Constraints and its stated exit code, and neither the active file nor the archive file changes (byte-identical); and the same holds for `advance` on a story id that exists only in the archive under a feature that is also in the active file (so it does not add a second copy of the story); and for a feature that is only in the active file all three behave exactly as before.

**AC5:** Given an archived feature, When `pipeline-state-writer.js` (the web adapter that advances through `advance`) and `scripts/review-server.js` (`POST /advance`) are asked to change it, Then each refuses without writing, the review server answering with a 4xx status and the same message; and for an active feature both behave as before.

**AC6:** Given a temporary repository whose active file does not hold an archived short-track feature and whose archive file does, with an artefact folder for it that has no `discovery.md`, When `scripts/validate-trace.sh` runs, and `scripts/validate-trace.ps1` runs where PowerShell is available, Then the discovery check does not fail for that folder (its track is read from the merged view), a standard-track archived folder without a discovery file still fails the check, and with no archive file both scripts behave as before.

**AC7:** Given the new script `scripts/ci-state-lookup.js`, When it is called for the three lookups the assurance gate performs (the regulated flag for a slug, the branch name to feature slug, and the stories of a slug) on a temporary root, Then it returns the same results as the inline code does today for an active feature, returns them for an archived feature, and exits without error and with an empty result when the slug is unknown or the archive is damaged; and `scripts/ci-audit-comment.js` and `scripts/extract-pr-slug.js` give the same output for the merged object as for an equivalent active-only object.

**AC8:** Given owner question 8 is answered, When `.github/workflows/assurance-gate.yml` is read, Then each of its inline lookups of the state file (the regulated flag, the pull request body and branch slug resolution, the auto-resolve step, the failure-path read and the story load) is replaced by a call to `scripts/ci-state-lookup.js`, no other step or permission of the workflow changes (read as a text comparison with master apart from those steps), and the workflow YAML still parses; until it is answered this AC is held and the contract row for the workflow is not signed.

**AC9:** Given the integrity script, When it runs against a root whose archive file is valid, Then it validates the archive file once (parses, `features` is an array, every entry has a slug and a structure `checkFeature` accepts) without rechecking per-story counts; and a damaged archive (not valid JSON, `features` not an array, an entry with no slug, or a slug present in both files without being a partial archive) exits 1 naming `.github/pipeline-state-archive.json`; and with no archive file it behaves as today and exits 0.

**AC10:** Given the report script, the six dashboard files and the journeys feature picker, When each is run or read against a root with archived features, Then the dashboards and the picker show active features only (unchanged), the report body is unchanged and the report adds one line `N features archived` (N from the archive file; omitted when there is no archive), and the guard register lists each of these readers as `tolerant` with the owner decision as its one-line reason.

**AC11:** Given the tests `check-gpa-sc05`, `check-bfl-s2`, `check-p4-enf-decision`, `check-p4-spike-a`, `-b1`, `-b2`, `-c`, `-d` and the end-to-end spec `fpd-s1-walkthrough-capture.spec.js`, plus those of the three verify-at-build tests and `check-detect-programme-candidates.js` that fail on the trial branch's files, When each is run on today's master files and on the trial branch's state and archive files placed in a scratch copy, Then each passes in both cases, every assertion it had is kept, and one that already passed on the trial files is left unedited.

**AC12:** Given the guard test `tests/check-sarm-s1-reader-merge.js`, When it runs after this story, Then its register holds no `known-pending` entry, every file the guard flagged before is either converted (and no longer flagged) or registered with a class and reason, and its other tests (loader, planted files, stale entries) still pass.

**AC13:** Given the repository after the change, When `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js`, `scripts/lib/pipeline-state-loader.js` and `src/web-ui/modules/repo-work.js` are compared with master, Then they are byte-identical.

**AC14:** Given the new test file `tests/check-sarm-s2-reader-merge.js`, When `npm test` runs, Then `scripts/run-all-tests.js` picks it up, it passes, and it finishes in under 30 seconds on its own; the edited existing tests and the guard still pass.

## Out of Scope

- `src/web-ui/modules/repo-work.js` and the other connected-repository readers (owner question 2).
- A tool to move an archived feature back to the active file (a refusal message points to it; it would be its own story).
- The structural split of the state file, the archive script's selection rule, which features are archived, and the archive branch itself.
- A visible "include archived" switch on boards and dashboards (owner question 3 recommends it as a later story).
- Any edit to `.github/pipeline-state.json` or `.github/pipeline-state-archive.json`.
- The one-off historic scripts and the readers already classified `not-a-lookup` or `out-of-scope` in the guard register.

## NFRs

- **Security:** the new script and the lookup join fixed relative paths to a root they are given; no path from request data reaches them. The review server, the playback and journey routes keep their existing slug allowlists and path guards; an archived feature is accepted by the allowlist only because it is found by the lookup. Nothing new is written, and a refusal writes nothing.
- **Performance:** a lookup that hits the active file never reads the archive file. The integrity script parses the archive once. The new test file finishes in under 30 seconds.
- **Compatibility:** on today's master (no archive of the further features) every edited reader and command behaves as before.

## Complexity Rating

**Rating:** 3
**Scope stability:** Unstable until three things are confirmed at build: the exact failures on the trial branch (the full-suite list), owner question 8, and the list of consumers of the `server.js` local-first return value (see the review). The size is the main risk: see the proposed split in the review and the definition of ready (sarm-s2a: helper, readers and guard; sarm-s2b: commands, integrity, validate-trace; sarm-s2c: workflow and script, tests).
