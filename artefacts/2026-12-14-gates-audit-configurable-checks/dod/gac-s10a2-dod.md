# Definition of Done: Platform floors, the loader and the validators reading their numbers (gac-s10a2)

**PR:** https://github.com/heymishy/skills-repo/pull/1206 | **Merged:** 2026-12-18 (merge commit 8883faeb7)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a2.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s10a2-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s10a2-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge
**Date:** 2026-12-18

**Outcome:** COMPLETE WITH DEVIATIONS

---

## AC Coverage

Verification strength tags: `unit`, `integration-real-code`, `live-verified`, `production-observed`. The new loader and the validators' settings parameter are exercised by tests of the real code, plus the reviewer's differential of the old and new validators over the repository's artefacts. Nothing in the product passes organisation settings to the validators yet (the callers arrive in later stories of this group), so nothing is `live-verified` or `production-observed`, and nothing could be. I re-ran the story's test file on merged master: 96 passed, 0 failed.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: Given `governance/platform-floors.json` deleted, empty, corrupt, an array, or holding a floor that is not an integer from 3 to 20 (one table-driven... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC2 | ✅ | Criterion: Given a corrupt floors file, the platform modes as shipped in `governance/check-modes.json` and an organisation file raising the criteria minimum t... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC3 | ✅ | Criterion: Given `governance/check-modes.json` deleted, corrupt, or valid for four of the five `STAGE_NAMES` and invalid for the fifth (one row each), When `l... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC4 | ✅ | Criterion: Given `validate` with no `settings` and a story with 3 acceptance criteria all in Given/When/Then form, When it runs `definition-complete` and then... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC5 | ✅ | Criterion: Given `settings` `{ acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }` and a story with 3 acceptance criteria, When `validate` runs the `defi... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC6 | ✅ | Criterion: Given the same `settings` and the same 3-criteria story, When `validate` runs a DoR artefact for it under the name `definition-of-ready`, Then chec... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC7 | ✅ | Criterion: Given the same `settings` and a story with 4 criteria of which 3 are in Given/When/Then form, When `validate` runs its DoR artefact, Then check H2 ... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC8 | ✅ | Criterion: Given the alias, When the same call is made under the name `dor-signed-off`, Then the exit code, the error text and the per-check list (`checks`) e... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC9 | ✅ | Criterion: Given a value in `settings` that is `undefined`, `NaN` or `"4"`, When `validate` runs, Then the loader's floor is used for that value: 3, and 5 whe... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC10 | ✅ | Criterion: Given the `branch-complete` gate, When `validate` is called with `settings` and no `context`, and with `settings` and a real `context`, Then the ve... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC11 | ✅ | Criterion: Given the default value, When the three templated comparisons fail, Then each message equals the text above character for character (exact equality... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC12 | ✅ | Criterion: Given the edits to `cli-outer-loop.js`, When `node scripts/check-gate-list.js` and the tests T8c and T9c in `tests/check-cli-outer-loop.js` run (on... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. Re-run on merged master: check-gate-list reported 124 entries matching and check-cli-outer-loop 33 passed, 0 failed. | `unit` | None |
| AC13 | ✅ | Criterion: Given the frozen fixture, When the comparison test runs over every entry whose DoR file and story hashes still match, Then every verdict equals the... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. The comparison was run on a Windows checkout and the other line ending style was simulated; the pull request checks ran it on a Linux runner. | `unit` | None |
| AC14 | ✅ | Criterion: Given `src/enforcement/cli-outer-loop.js`, When a scan looks for the exact three patterns `acCount < 3`, `acMarkers.length < 3` and `gwtCount < 3`,... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. Re-checked by search on merged master: none of the three patterns remain in cli-outer-loop.js. | `unit` | None |
| AC15 | ✅ | Criterion: Given `validate(path, gate, tenantDir)` called with a tenant root directory that has no `governance/` files, and in a second row one whose `check-m... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC16 | ✅ | Criterion: Given `STAGE_GATES` in `gate-check-results.js` and `STAGE_NAMES` in `platform-floors.js`, When a test compares them, Then they are equal. Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC17 | ✅ | Criterion: Given a definition-of-ready artefact with no story reference header and `settings` of 4 and 4 (above the floor 3), When `validate` runs, Then check... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |
| AC18 | ✅ | Criterion: Given `setModesPath` called with a missing file and then with a valid file in one process, When `loadPlatformFloors` runs after each, Then the firs... Evidence: the named tests in `tests/check-gac-s10a2-platform-floors-and-validator-settings.js` for this criterion pass on merged master (96 passed, 0 failed); the reviewer's differential over the whole artefact tree agreed. | `unit` | None |

---

## Source Issue Closure

No source issue.

## Scope Deviations

None found. The implementation review confirmed the change touched the platform floors and modes files, the loader, the two validators, the check list, the frozen fixture with its generator, and the story's test.

## Process Deviations

The review passed (no HIGH findings) with one MEDIUM and two LOW findings, all fixed: a test that the loader returns a copy of its cached result (T82, shown to fail against a mutant that returns the cache itself), a test that a byte order mark is tolerated (T83, with a negative control), and a documentation block moved back above the right function. The review is by a separate AI agent, not independent of the model. Full suite in a disposable clone: 946 files with three timing-sensitive failures not caused by this story: check-obpf-s1-batch-skill-metadata-extraction passes alone, and check-pcr-s1-test-runner and check-rb-s3-harness-agnostic-instructions are known load flakes.

## Test Plan Coverage

96 assertions pass on merged master (the plan proposed 89 tests; the review added T82 and T83 and the builder some more). The sibling suites named in the plan (the web check results, the gate advance validation, the command line outer loop) still pass.

## NFR Status

Performance: the loader adds under 5 milliseconds per validator call (T79); this is a wall-clock test that could flake on a loaded runner. Reliability: every bad floors or modes file fails closed (both floors fall to 3, every stage blocks), the loader never throws, and it returns a copy. Audit: verdicts with default settings are unchanged across 61,328 cases in the reviewer's differential.

## Follow-ups

- Nothing calls the settings yet except the validators themselves; the first real use is the confirm-path wiring in the later stories of this group, so the behaviour for a real organisation is unconfirmed.
- The validators drop the loader's notices; the recording and display stories (gac-s10b2a and gac-s10c4b) show them.
- The fixture records only the test plan and review hashes as dependencies, so another file referenced from a readiness record could drift and give a visible failure (578 matching entries against a floor of 40).
- The frozen fixture was verified on the other line ending style by simulation locally; the pull request's checks ran on a real Linux runner.
- Callers of the rule interpretation function must wrap the call (a throw means refuse the stage): gac-s10b and gac-s10c.

## Metrics

Metric 2 (the diagram matches what actually runs) and the Tier 3 metric (no edit takes effect below a platform floor): the platform floors and the validators' reading of them now exist and are tested, but no organisation setting reaches them yet, so neither metric has moved.
