## Story: Every reader of the pipeline state file sees archived features and stories as well (the loader, the guard test and the five known readers)

**Story ID:** sarm-s1
**Track:** short
**Feature folder:** artefacts/2026-12-23-state-archive-reader-merge/ (sarm is short for state archive reader merge)

## User Story

As a **platform owner**,
I want to **have one shared loader that returns the active pipeline state file and the archive file together, every tool or test that finds a feature or story by slug or id go through it, and a guard test that fails when a new reader looks one up in the active file alone**,
So that **archiving finished features out of `.github/pipeline-state.json` to bring it under 1 MB never again breaks a test or tool that asks for a feature or story that has moved to `.github/pipeline-state-archive.json`**.

## Benefit Linkage

**Metric moved:** Metric: tests and tools that fail with "feature not found", "story not found" or "story artefact not found" after features are moved to the archive file. Today it is five known on the trial branch `chore/archive-completed-features-2026-12-23` after 152 features were archived (`tests/check-kfd1-kanban-card-and-detail-page-cx.js`, `tests/check-psh-s1-schema.js`, `tests/check-sri-s1-story-registration-integrity.js` and, through it, `tests/check-cat-s6-regression-verification.js`, and `tests/check-gpa-sc03-cli-validate-ci.js`), with about 130 more features still to archive and more failures expected; the target is none, measured by running the full suite on the trial branch with these changes applied (the full-suite failure list the owner is sending shows the remaining readers, which are the second story, sarm-s2).
**How:** A single loader module returns a read-only merged view (active file plus archive file, using the existing `mergeState` function) and a lookup helper that reads the archive file only when the active file has no match. The five known readers use it, and a guard test lists every file that reads the active file alone for a lookup, so a new reader cannot be added unnoticed and the remaining readers (sarm-s2) have a visible, shrinking list.

## Why this is split in two

The search of the whole repository (`reference/reader-inventory.md`) found 244 files that mention the state file by name, of which 33 look a feature or story up in the active file alone: 19 non-test files and 14 test files. That is too many to change safely in one sitting. sarm-s1 builds the loader and the guard and converts the five readers already seen failing; sarm-s2 converts the other 27 (18 non-test files and 9 tests) once the owner has answered the questions in `reference/owner-questions.md` and the full-suite failure list has fixed its exact scope. sarm-s2 is not written yet.

## What the loader is

A new module `scripts/lib/pipeline-state-loader.js` (plain Node, no new dependency, in the same folder as the other shared helpers that `src/` already requires from `scripts/lib/`). It requires `mergeState` from `scripts/archive-completed-features.js` and does not copy its logic. It exports:

- `loadActive(repoRoot)`: the parsed active file, exactly as a direct read returns it.
- `loadMerged(repoRoot)`: the active file merged with the archive file through `mergeState`; a deep copy, never written back anywhere.
- `findFeature(repoRoot, slugOrId)`: reads the active file; on a miss only, reads the archive file; returns `{ feature, archived }` or `null` (`archived` is `true` when the feature came from the archive file).
- `findStory(repoRoot, storyIdOrSlug)`: the same, over flat stories (`feature.stories[]`) and epic-nested stories (`feature.epics[].stories[]`), matching `id` or `slug`; returns `{ feature, story, archived }` or `null`.

A missing or unreadable archive file is a lookup miss, never an error. The loader never writes either file.

## Architecture Constraints

- Plain Node.js (CommonJS) with no new dependency (the CommonJS rule in the architecture guardrails; ADR-012, platform-agnostic: nothing vendor-specific). `mergeState` is reused from `scripts/archive-completed-features.js`, not copied, so the merge rule has one owner.
- ADR-011 (artefact-first: a new governance check script under `tests/` or `scripts/`, and a change touching the archive mechanism of the state file, need a story chain): this story and its folder are that chain. The new guard test and the new loader are in scope only through it.
- ADR-003 (schema-first: fields are defined before use): the loader adds no field to the state file and writes nothing; the transient `archived: true` marker on a merged story is the one `mergeState` already adds and is never written back, so `pipeline-state.schema.json` is untouched.
- ADR-008 (the definition of ready touch-point contract is binding at pre-merge): the contract file lists exactly the files that may change, and the build stops and reports rather than touching another.
- Guardrail (platform change policy in `CLAUDE.md`): `scripts/` and `src/enforcement/` change by pull request only; the state and archive files are not edited by this story (the harness rule for `skills advance` is not engaged because nothing is advanced).
- Constraint: the archive script's own selection rule (which features are archived) and which features get archived are not changed here.
- Constraint: the loader is read-only. Any reader that also writes (for example `skills advance`) keeps writing to the active file only; whether such a call on an archived feature is refused or un-archives is an owner question (`reference/owner-questions.md`, question 4) and is sarm-s2.
- Constraint: tests that read committed files tolerate CRLF line endings, and no test freezes a copy of a file other stories edit; the guard reads files live.
- Public repository: wording in code, messages and artefacts stays generic.

## Dependencies

- **Upstream:** None. The archive mechanism (`scripts/archive-completed-features.js`, `mergeState`) already exists on master.
- **Decisions:** `decisions.md` and `reference/reader-inventory.md` in this feature folder; `reference/owner-questions.md` for the open questions.
- **Downstream:** sarm-s2 (every other reader), and the archive of about 130 further features, which should not be merged to master until sarm-s2 is built.

## Acceptance Criteria

**AC1:** Given a repository root whose active file holds feature F1 (with a flat story S1 and an epic-nested story S2) and whose archive file holds feature F2 (fully archived, with story S3), When `findFeature` and `findStory` are called for F1, S1 and S2, Then each is returned with `archived: false` and the archive file is not read at all (checked by making the archive file malformed JSON and by counting reads through an injected file reader).

**AC2:** Given the same root, When `findFeature(F2)` and `findStory(S3)` are called, Then each is returned with `archived: true`; and for the two partial-archive formats `mergeState` accepts (a feature in both files with `completedStories`, and with `stories`) a story that exists only in the archive is found with `archived: true` and the feature returned for it is the merged one; and an id or slug that is in neither file returns `null` for both helpers.

**AC3:** Given any of the four exports, When it is called, Then neither the active file nor the archive file is modified (byte-identical before and after), and changing a returned object does not change a later call's result (the merged view is a copy).

**AC4:** Given an archive file that is absent, empty, or not valid JSON, When any export is called, Then it does not throw; `findFeature` and `findStory` return `null` for an id not in the active file, and `loadMerged` returns the active data unchanged.

**AC5:** Given `tests/check-kfd1-kanban-card-and-detail-page-cx.js`, `tests/check-psh-s1-schema.js` and `tests/check-sri-s1-story-registration-integrity.js`, When each looks up its feature or stories, Then it does so through the loader (so it passes whether a feature sits in the active file or the archive file), and the test passes on today's master files and on the trial branch's state and archive files placed in a scratch copy of the repository; `tests/check-cat-s6-regression-verification.js`, which only runs `check-sri-s1`, passes unchanged in both cases.

**AC6:** Given a story whose `dorStatus` is `signed-off` and which sits only in the archive file, When `checkHGates` in `src/enforcement/governance-package.js` runs for it, Then it takes the same skip path it takes for a story in the active file (exit 0, "SKIP" text) because it finds the story through the loader; and `tests/check-gpa-sc03-cli-validate-ci.js` passes on today's master files and on the trial branch's files in a scratch copy, its T5 choosing the signed-off story through the loader.

**AC7:** Given the new guard test, When it scans every `.js` file under `src/`, `scripts/`, `bin/`, `.github/scripts/` and `tests/` (CRLF tolerant, read live), Then every file that contains the state file name together with a read call and does not use the loader, `mergeState` or the archive file name is on a register held in the test, each entry with a class (`known-pending` with story `sarm-s2`, `tolerant`, `not-a-lookup`, or `out-of-scope`) and a one-line reason; a flagged file missing from the register fails the test naming the file; a register entry whose file no longer exists, or no longer reads the active file, also fails (so the list cannot go stale); and the register lists the readers in `reference/reader-inventory.md` as it stands at build time.

**AC8:** Given a planted file in a scratch folder that reads the active file alone to find a feature by slug, and a second planted file that does the same through the loader, When the guard's scanning function is run over the scratch folder, Then the first is flagged and the second is not; this proves the guard fails when a new reader is added.

**AC9:** Given the repository after the change, When `.github/pipeline-state.json`, `.github/pipeline-state-archive.json` and `scripts/archive-completed-features.js` are compared with master, Then they are byte-identical (the loader imports the archive script and does not edit it).

**AC10:** Given the new test file `tests/check-sarm-s1-reader-merge.js`, When `npm test` runs, Then the file is picked up by `scripts/run-all-tests.js`, passes, and finishes in under 30 seconds on its own; and the four edited existing test files and `check-cat-s6-regression-verification.js` still pass on today's master files.

## Out of Scope

- The archive script's own selection rule (what counts as completed) and which features are archived: unchanged and not decided here.
- Any edit to `.github/pipeline-state.json` or `.github/pipeline-state-archive.json`, and the archive of the further features.
- Every other reader (sarm-s2): `skills advance`, `gate-advance` and `init`, the web pages, the review server, the trace validation scripts, the assurance gate workflow, the dashboards, and the remaining tests.
- The web reader for connected repositories in `src/web-ui/modules/repo-work.js` (it reads other repositories through the fetch adapter, not this checkout; see owner question 2).
- Making a writer refuse or un-archive an archived feature (owner question 4).
- Changing how dashboards show archived features (owner question 3).

## NFRs

- **Security:** The loader joins fixed relative paths to the repository root it is given and reads only those two files; no path from request or user data reaches it. It writes nothing.
- **Performance:** A lookup that hits the active file reads only that file (about 1 MB after the archive, 2.4 MB before). The archive file (about 1.8 MB and growing) is parsed only on a miss, and at most once per call. The new test file finishes in under 30 seconds.
- **Compatibility:** On today's master the five edited readers behave exactly as before.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable for sarm-s1. The scope of sarm-s2 is not stable until the full-suite failure list arrives and the owner answers questions 3 to 6.
