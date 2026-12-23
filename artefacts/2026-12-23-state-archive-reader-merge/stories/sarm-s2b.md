## Story: State-changing commands refuse on archived features, the integrity script checks the archive file, and trace validation sees archived tracks (state archive reader merge, part 2b)

**Story ID:** sarm-s2b
**Track:** short
**Feature folder:** artefacts/2026-12-23-state-archive-reader-merge/ (sarm is short for state archive reader merge)
**Build order:** sarm-s1 (merged), sarm-s2a, then this story, then sarm-s2c. Second of three stories cut from the original sarm-s2 (owner answer to question 9: "Split in three (Recommended)", 2026-12-23). It needs the `findFeature` helper that sarm-s2a adds to `src/enforcement/state-archive-lookup.js`.

## User Story

As a **platform owner**,
I want to **have `advance`, `gate-advance`, `init` and the other writers refuse, with a clear message, to act on an archived feature, have the integrity script validate the archive file once, and have trace validation read feature tracks from the active and archive files together**,
So that **moving finished features to `.github/pipeline-state-archive.json` never lets a command create a feature twice, add a second copy of an archived story, or silently un-archive, and never makes CI fail the discovery check for an archived short-track folder**.

## Benefit Linkage

**Metric moved:** the second count named in sarm-s2a's benefit linkage: commands that change the state file and would act wrongly on an archived feature, plus CI failures from trace validation on archived folders. Today seven entries on the guard register belong to this story (`src/enforcement/cli-advance.js`, `cli-gate-advance.js`, `cli-init.js`, `src/web-ui/adapters/pipeline-state-writer.js`, `scripts/review-server.js`, `scripts/validate-trace.sh`, `scripts/validate-trace.ps1`); target after this story: those seven are off the `known-pending` list, and a damaged archive file is caught by the integrity script. Measured by the guard, by the new tests and by the full suite on the trial branch.
**How:** a refusal that uses `findFeature` and `findStory` from `src/enforcement/state-archive-lookup.js`; a one-time archive validation in `scripts/check-pipeline-state-integrity.js`; the track map in the two validate-trace scripts built from the active file plus the archive file.

## Owner decisions this story applies

`advance`, `gate-advance` and `init` refuse on an archived feature and never silently un-archive; trace validation uses the merged view and the integrity script validates the archive file (sarm-s1 sign-off, questions 4 and 6). Exit codes follow each command's existing convention (Decision 8).

## What changes (the exact file list is in the DoR contract)

1. **Refusals:** `src/enforcement/cli-advance.js` (feature lookup about line 149 and the read at about 267 to 280), `cli-gate-advance.js` (about 37 and 243) and `cli-init.js` (duplicate-slug check about 73) refuse on an archived feature with the message `feature <slug> is archived; its record lives in .github/pipeline-state-archive.json; restore it before changing it`: exit 8 for `advance` and `gate-advance`, exit 2 for `init`. `advance` also refuses a story id that exists only in the archive under a feature that is still in the active file (so no second copy is created). Nothing is written on a refusal.
2. **Writers beside them:** `src/web-ui/adapters/pipeline-state-writer.js` (which advances through `advance`) and `scripts/review-server.js` (`POST /advance`, about line 98) refuse in the same way; the review server answers with a 4xx status.
3. **Integrity script:** `scripts/check-pipeline-state-integrity.js` validates `.github/pipeline-state-archive.json` once and does not recheck per-story counts.
4. **Trace validation:** `scripts/validate-trace.sh` (track map about line 141 and the discovery exemption about 201) and `scripts/validate-trace.ps1` (about 83) build their track map from the merged view.
5. **Guard register:** `tests/check-sarm-s1-reader-merge.js` is edited only in its register (AC5).

## Architecture Constraints

- ADR-012 (platform-agnostic) and the CommonJS guardrail: plain Node (and the existing shell and PowerShell for validate-trace), no new dependency. ADR-013: `src/enforcement/` stays self-contained, and nothing under `src/` requires `scripts/`; `scripts/validate-trace.*` and the integrity script read the archive file directly or through `scripts/lib/pipeline-state-loader.js`.
- ADR-011 (artefact-first): this story and its folder are the chain for the new test file and the change to the state-changing commands' behaviour.
- ADR-003 (schema-first): no field is added to the state file or the schema; a refusal writes nothing.
- ADR-002 (gates use evidence fields): the refusal and the merged track map change only where a feature is looked up, not what any gate or check judges.
- ADR-008 (the definition of ready contract is binding at pre-merge): every file is listed in the contract.
- Platform change policy in `CLAUDE.md`: `scripts/` and `src/enforcement/` change by pull request only. `skills advance` harness rule: this story changes the harness itself; no state file is edited by hand and the orchestrator applies bookkeeping after the merge.
- Constraint: tests that read committed files tolerate CRLF line endings and never freeze a copy of a file other stories edit; no test calls the real `advance` against the repository's real state file.
- Public repository: wording in code, messages and artefacts stays neutral.

## Dependencies

- **Upstream:** sarm-s1 (merged) and sarm-s2a (the `findFeature` helper).
- **Decisions:** `decisions.md` (Decisions 6 to 11), `reference/owner-questions.md`.
- **Downstream:** sarm-s2c (builds after this, and clears the last `known-pending` entries).

## Acceptance Criteria

**AC1:** Given a feature that exists only in the archive file, When `advance` (and `node bin/skills advance <slug> <story> field=value` run as a child process), `gateAdvance` and `init` with that slug are each run, Then each refuses with the message in "What changes" and its stated exit code (8, 8, 2), and neither the active file nor the archive file changes (byte-identical); and the same holds for `advance` on a story id that exists only in the archive under a feature that is also in the active file, with no second copy of the story added; and for a feature that is only in the active file, and for a new slug passed to `init`, all three behave exactly as before.

**AC2:** Given an archived feature, When `pipeline-state-writer.js` and `scripts/review-server.js` (`POST /advance`) are asked to change it, Then each refuses without writing, the review server answering with a 4xx status and the same message; and for an active feature both behave as before.

**AC3:** Given a temporary repository whose active file does not hold an archived short-track feature and whose archive file does, with an artefact folder for it that has no `discovery.md`, When `scripts/validate-trace.sh` runs, and `scripts/validate-trace.ps1` runs where PowerShell is available, Then the discovery check does not fail for that folder (its track is read from the merged view), an archived standard-track folder without a discovery file still fails the check, and with no archive file both scripts behave as before.

**AC4:** Given the integrity script, When it runs against a root whose archive file is valid, Then it validates the archive file once (parses, `features` is an array, every entry has a slug and a structure the script's feature check accepts) without rechecking per-story counts; a damaged archive (not valid JSON, `features` not an array, an entry with no slug, or a slug present in both files that is not a partial archive) exits 1 naming `.github/pipeline-state-archive.json`; and with no archive file it behaves as today and exits 0. If the build finds a rule in the script that resolves a story by id across features, that rule uses the merged view and the story is amended with a test before it is built.

**AC5:** Given the guard test `tests/check-sarm-s1-reader-merge.js`, When it runs after this story, Then the following seven entries are no longer `known-pending` because their files now handle archived features: `src/enforcement/cli-advance.js`, `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-init.js`, `src/web-ui/adapters/pipeline-state-writer.js`, `scripts/review-server.js`, `scripts/validate-trace.sh` and `scripts/validate-trace.ps1`; the reason of the `tolerant` entry for `scripts/check-pipeline-state-integrity.js` is updated to say it also validates the archive file; every other entry is unchanged and the guard's other tests still pass.

**AC6:** Given the repository after the change, When `.github/pipeline-state.json`, `.github/pipeline-state-archive.json`, `.github/pipeline-state.schema.json`, `scripts/archive-completed-features.js` and `scripts/lib/pipeline-state-loader.js` are compared with master, Then they are byte-identical.

**AC7:** Given the new test file `tests/check-sarm-s2b-reader-merge.js`, When `npm test` runs, Then `scripts/run-all-tests.js` picks it up, it passes, and it finishes in under 30 seconds on its own; the guard and the existing tests of the edited files (including the tests of `advance`, `gate-advance`, `init`, the review server and the integrity script) still pass.

## Out of Scope

- The `src/` readers and lists (sarm-s2a); the CI script, the assurance gate workflow and the converted tests (sarm-s2c).
- A tool to move an archived feature back to the active file (the refusal message points to it; it would be its own story).
- Rechecking per-story counts of archived stories, the other trace checks (test plan coverage, blockers, schema validity), and any edit to the state or archive files.
- `src/web-ui/modules/repo-work.js` and connected-repository writers.

## NFRs

- **Security:** a refusal writes nothing; existing guards in the commands (prototype pollution guard, path guard) are kept; the review server keeps its existing request handling. No path from request data reaches the archive lookup.
- **Performance:** a command on an active feature reads the archive file only when the active lookup misses; the integrity script parses the archive once.
- **Compatibility:** on today's master (no archive of further features) every edited command and script behaves as before.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable. One item to confirm at build: whether the integrity script has a cross-story rule (AC4, last sentence).
