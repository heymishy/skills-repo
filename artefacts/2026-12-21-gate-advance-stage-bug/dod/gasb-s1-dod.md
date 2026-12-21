# Definition of Done: Every gate advance moves the story or feature to the gate's own pipeline stage (gasb-s1)

**PR:** https://github.com/heymishy/skills-repo/pull/1224 | **Merged:** 2026-12-21T19:17:01Z (merge commit 6c48371c0)
**Story:** artefacts/2026-12-21-gate-advance-stage-bug/stories/gasb-s1.md
**Test plan:** artefacts/2026-12-21-gate-advance-stage-bug/test-plans/gasb-s1-test-plan.md
**DoR artefact:** artefacts/2026-12-21-gate-advance-stage-bug/dor/gasb-s1-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

This is the story that makes `gate-advance` (the command that validates an artefact and then advances a story across a gated stage boundary) write the gate's own pipeline stage by itself when the caller names no stage. The seven gates and the `definition-of-ready` alias are pinned to a frozen table in `src/enforcement/cli-gate-advance.js`, applied after sequencing, the field allow-list and validation. Deviations: tests were added after the plan (R1 to R5, 88 assertions against 65 planned tests), one existing test assertion (T59 of `check-gac-s10c1b-cli-thresholds.js`) was changed as the story allowed, the missing-argument message wording differs from the plan, and several planned checks are not evidenced as run (listed below).

---

## AC Coverage

Layer: every criterion below is asserted by the plain Node story file `tests/check-gasb-s1-gate-advance-stage.js` (88 assertions: 78 as built plus R1 to R5 added by the independent review), except AC9 which is a regression guard over existing files and AC10 which is partly a read of the skill text. AC (Acceptance Criterion) identifiers follow the story file. Test identifiers follow the test plan: T1 to T10u are plan names (T1 pure helper per gate, T1e end to end, and so on); the file's own numbering of its 88 assertions is not reproduced here.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: with named fields and no stage, each of the seven gates writes the pinned stage together with the named fields, with their usual coercions. Passes (T1 for eight gate names, T1e end to end for one gate of each layer). | `integration-real-code` | End to end only for one gate of each kind (discovery-approved, test-plan-complete, definition-of-done); the other gates are covered at the helper level, as the plan and review state |
| AC2 | ✅ | Criterion: a call with no `field=value` arguments exits 0 and writes the pinned stage; a missing positional argument still exits 8 with the `gate-advance` usage. Passes (T2, T2e, T2m). | `integration-real-code` | The missing-argument message now starts `Missing required argument(s). Usage: ...` and the test checks it contains the usage text (builder's deviation, named in the PR) |
| AC3 | ✅ | Criterion: a stage named in the short spelling, the long spelling or both is written as named with no default added; `feature.stage` at the feature-level gates likewise. Passes (T3, T3e; review tests R2 and R3 added for a stage named inside another field's value and a field that merely starts with `stage`). | `integration-real-code` | R2 and R3 added after the plan (survivors of mutations M26 and M30) |
| AC3a | ✅ | Criterion: `feature.stage` named at a story-level gate is refused with exit 8 and the existing "does not write" message, nothing written. Passes (T3f, four gates; the `definition-of-ready` alias is covered by T3 and T4). | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a stage the gate does not accept exits 8 with "does not write" and the state file unchanged. Passes (T4, eight names). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: a missing or invalid artefact, or unmet sequencing, exits non-zero with nothing written, including the default. Passes (T5v for eight names, T5s for five gates; mutation M23, default written when validation fails, was killed). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a field outside the allow-list is refused with nothing written and the default adds only the one stage field. Passes (T6). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: at a feature-level gate with no other field, only the feature's `stage` and `updatedAt` change and no story record is created or edited. Passes (T7). The integrity script's acceptance of the value is covered by T8; the plan names verification script scenario 8 (scratch clone) for the script itself, and no record that it was run was found. | `integration-real-code` | The integrity script run on a scratch clone is not evidenced (see Not run) |
| AC8 | ✅ | Criterion: every pinned value is in both the visualiser's stage list and the integrity script's valid feature stages, read live. Passes (T8). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: every existing test that calls `gateAdvance` or reads the check list lines or the definition of done skill passes unchanged except T59 of `check-gac-s10c1b-cli-thresholds.js`. Evidence: that file 76 of 76 (twice in the review), `check-gac-s1-check-list.js` and `scripts/check-gate-list.js` pass, and the full suite in a disposable clone (962 files, 5 failed, none from this story: three known load-related timing tests and two that failed only because WSL's `bash` was found instead of Git Bash and pass alone). All PR checks passed. | `integration-real-code` | T59 assertion changed as the story named: it now compares against `advance` called with the defaulted fields and still asserts nothing is written; the test name, count and order are unchanged. No record was found that each caller file was run one by one (verification scenario 9) |
| AC10 | ✅ | Criterion: the skill's state update section shows the `gate-advance` call and says the gate sets the stage; the usage text of `bin/skills` and `cli-gate-advance.js` says the stage is written when none is named. Passes (T10, T10u). | `integration-real-code` | The skill wording is checked by phrases only (review finding L3, accepted); the owner had not read the skill bullet at the time of the pull request ("wording is the builder's; please read it") |
| AC11 | ✅ | Criterion: the new file is picked up by `scripts/run-all-tests.js`, passes and runs in under 30 seconds alone. Passes (T9; about 1.7 s alone). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **88 assertions against 65 planned tests.** The independent review found survivors among its mutations (a frozen table, a lookup without an own-property check, a loose named-stage match, a stage named inside another field's value, a field that merely starts with `stage`) and added R1 to R5 (10 assertions, 78 became 88).
2. **One existing test assertion edited,** T59 of `tests/check-gac-s10c1b-cli-thresholds.js`, as AC9 listed. It runs about 16 to 27 s alone.
3. **Missing-argument message wording** differs from the plan (see AC2).
4. **Behaviour change recorded as an owner decision at definition of ready:** a call with no fields now succeeds and writes the stage at every gate (before: usage error, exit 8); `dorStatus` has no default; re-running an earlier gate moves the stage back; a mistyped story id at a story-level gate creates a record with a warning, as `advance` already does.

## Test Plan Coverage

**Tests from plan implemented:** 65 planned (counting every gate case as one), 88 assertions built in `tests/check-gasb-s1-gate-advance-stage.js`.
**Tests passing:** 88 / 88 alone (about 1.7 s).

**Red-first:** before any source edit the file ran 40 passed, 38 failed.
**Independent review:** PASS WITH FINDINGS, no high or medium finding. Three LOW findings: L1 fixed by added tests, L2 (helper exported for the tests, as designed) and L3 (skill wording checked by phrases only) accepted.
**Mutations:** 31 run, 28 killed (three only after tests were added), 3 equivalent mutants. One skill-text survivor (M33, the example call losing its artefact path argument) is accepted under L3.
**Linux check (WSL, node 20, branch merged with master):** gasb-s1 88, gac-s10c1b 76, check list 56, gac-s10c3a 45, gate list OK.
**Full suite in a disposable clone:** 962 files, 5 failed, none from this story (see AC9).
**PR checks (`gh pr checks 1224`):** all nine passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A and Scenario B E2E (staging), Validate traceability chain, Watermark gate.

**Not run or not evidenced:** the scratch-clone integrity script check (verification script scenario 8) and the one-by-one run of every existing caller file (scenario 9); no record of either was found. Whoever runs the verification script (the owner or the orchestrator) can confirm them. The owner's reading of the verification script and of the skill bullet was open at the definition of ready (warning W4) and no later confirmation was found.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Check list line citations hold (nothing inserted above line 221 of `cli-gate-advance.js`) | ✅ | `check-gac-s1-check-list.js` and `scripts/check-gate-list.js` pass (review and Linux check). |
| New test file under 30 seconds | ✅ | About 1.7 s alone (AC11). |

## Metric Signals

The story's metric is the number of separate `advance stage=...` corrections needed after a gate advance, target none. It is re-measured by searching later `dod/` records for a separate stage call; no measurement exists yet, so no value is recorded. This definition of done is the first one written after the change, and its follow-on state command should be run without a separate stage call to give the first data point.

## Follow-ups

- The boolean-as-text and undated-slug messages are separate stories (owner decisions C4 and C5).
- The other six gate skills carry no note about the default stage for now (owner decision C7).
