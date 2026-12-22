# Implementation plan: gac-s22, the pipeline state integrity script rejects a bad gateChecks record

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s22-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s22-dor-contract.md
**Worktree:** .worktrees/gac-s22, branch feature/gac-s22, from origin/master at b8327805a.

Abbreviations: AC (acceptance criterion), CRLF (carriage return and line feed line endings).

## File map

| File | Change |
|------|--------|
| scripts/check-pipeline-state-integrity.js | New rule C30: named bound constants, two fixed reason lists (`GATECHECKS_RECORD_REASONS`, `GATECHECKS_ENTRY_REASONS`), a function `checkGateChecks(featureSlug, story)`, one call from `checkStory` (placed before the early return on a missing testPlan so every story is reached), the header lines, and C30 cases in the inline self-tests (including the fully valid fixture code list). `VALID_FEATURE_STAGES` and every other rule, message and the count line are untouched. |
| tests/check-gac-s22-state-integrity-gatechecks.js | New, 78 numbered tests. Each batch of refusal rows is one child process run of a copy of the script in a temporary folder; each row is its own named test. |
| artefacts/.../plans/gac-s22-plan.md | This file. |

## Tasks

1. Red: write the test file, run it alone, commit it failing, record the red counts below.
2. Add `checkGateChecks` and the constants (one pure function, no data value in any message beyond the slug, the story id and a gate name cut to 40 printable characters).
3. Call it from `checkStory`, update the header and the self-tests.
4. Run the new file and the eight named existing files alone, the script on the real state, and `scripts/check-gate-list.js`.

## Red run (before the script was touched)

`node tests/check-gac-s22-state-integrity-gatechecks.js`: 11 passed, 67 failed in 1.5 s. Expected from the test plan: 10 passing controls and 68 failing. The one difference is T72 (the same state with `gateChecks` removed reports only C13), which passes today because it never needed C30; the test plan listed it with the failing group. Passing today: T1 to T7, T72, T73, T75, T78. Deviation recorded, no change to the story.

## Green run

New file: 78 passed, 0 failed (1.5 s). The script alone on the real state: 167 self-tests passed, 0 fail, exit 0 (943 stories in this checkout). Run alone, unchanged, all pass: check-gac-s17a-record-checks (43, 3.9 s), check-gac-s1-check-list (56), check-gasb-s1-gate-advance-stage (88), check-bfl-s2-real-ci-failures (9), check-shr1-schema-harness (11), check-b3-boolean-coercion (21), check-wfe-s1-complete-feature-entries (7), check-tst-s1-baseline-triage (19), scripts/check-gate-list.js OK. check-pcr-s1-test-runner failed once on its own per-file timing average (953.6 ms against a 749.8 ms limit, a wall-clock measure under load, 38 s) and passed on the rerun (14 checks, 30 s).
