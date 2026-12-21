# Root cause: a definition-of-done gate advance leaves the story at `branch-complete`

**Date:** 2026-12-21
**Observed:** nine times, 2026-12-17 to 2026-12-21, on every story of the gates audit feature.
**Reproduced:** 2026-12-21 on a scratch copy (a temporary repository root with its own `.github/pipeline-state.json`, never the real file), calling `gateAdvance` from `src/enforcement/cli-gate-advance.js` with `NODE_ENV=test` and a real definition-of-done artefact.

## What the code does

`gateAdvance()` in `src/enforcement/cli-gate-advance.js` does five things in order: argument presence check, sequencing check (`checkGateSequencing`), field allow-list check (`checkGateFields`), artefact validation (`validate` from `cli-outer-loop.js`), then `advance(featureSlug, storyId, rawFields, repoRoot)`. The `rawFields` handed to `advance()` are exactly the `field=value` arguments the caller typed. No gate adds a field of its own. The gate name is used only to pick the validator, the sequencing rule and the allow-list; it is never written to the story.

`src/enforcement/gate-map.js` is a plain name-to-validator registry with no stage information. `bin/skills` passes the arguments through untouched.

So no gate of the seven sets `stage` by itself. The earlier gate advance to `branch-complete` set the stage only because the branch-complete skill (`skills/branch-complete/SKILL.md`) tells the operator to pass `stage=branch-complete` explicitly. The definition-of-done skill's state update section lists `stage: "definition-of-done"` as a field to set, but never shows a `gate-advance` call, so nothing in the documented route puts `stage=definition-of-done` on the command line.

## Reproduction (scratch copy, story at `branch-complete`, `prStatus` merged, valid definition-of-done artefact)

| Call | Result | Stage afterwards |
|------|--------|------------------|
| no fields | exit 8, usage text of `advance` | `branch-complete` |
| `dodStatus=complete acVerified=3 releaseReady=true` | exit 0, fields written | `branch-complete` |
| `stage=definition-of-done dodStatus=complete` | exit 0 | `definition-of-done` |

## What each gate writes today and what its documentation says

The fields a gate may write are limited by the allow-list `GATE_WRITES` in `cli-gate-advance.js`; the allow-list also accepts the gate's stage values. Nothing is written unless the caller passes it.

| Gate | Stage values the allow-list accepts | Stage written when the caller names none | Stage the skill says to set |
|------|-------------------------------------|------------------------------------------|-----------------------------|
| `discovery-approved` | `discovery`, `discovery-approved` | none | `discovery` (discovery skill) |
| `benefit-metric-active` | `benefit-metric`, `benefit-metric-active` | none | `benefit-metric` |
| `definition-complete` | `definition`, `definition-complete` | none | `definition` (feature level) |
| `test-plan-complete` | `test-plan`, `test-plan-complete` | none | `test-plan` |
| `dor-signed-off` | `definition-of-ready`, `dor-signed-off` | none | `definition-of-ready` |
| `branch-complete` | `branch-complete` | none | `branch-complete` (skill passes it explicitly) |
| `definition-of-done` | `definition-of-done` | none | `definition-of-done` |

Reading of the documentation: CLAUDE.md's gate-advance mandate calls the seven gate names "gated stage values" and says to use gate-advance "when advancing a story across a gated stage boundary", but it does not say the command writes the stage. The mandate's own example, the cdg.7 tests and the css-s1 tests all pass `stage=<value>` explicitly, so scripted callers rely on passing it. `standards/governance/delivery-patterns.md` shows the post-merge step as `advance ... prStatus=merged stage=definition-of-done`, again explicit.

For five of the seven gates the stage the skill sets differs from the gate name (`test-plan` against `test-plan-complete`, `definition-of-ready` against `dor-signed-off`, and so on), so a default for those gates would have to pick one of two accepted spellings: that is a vocabulary choice and is left to the owner. For `branch-complete` and `definition-of-done` the stage the skill sets and the gate name are the same word, so a default is unambiguous; `branch-complete` already works because its skill passes the stage, which leaves `definition-of-done` as the one gate where the documented route has a gap.

## Related quirks seen in the same area

1. **`dor-signed-off` printed usage and did nothing.** Not a gate defect: with no `field=value` argument at all, `advance()` returns its own usage text and exit 8 after validation has passed, so nothing is written. The message names `advance`, not `gate-advance`, which misled the operator. The same cause is why AC2 of gasb-s1 matters for the definition-of-done gate. Whether `dorStatus=signed-off` should be a default at that gate is an owner choice (see the confirmations).
2. **`hasDesignSystemTrack` stored as the text `true`.** `BOOLEAN_FIELDS` in `cli-advance.js` lists `releaseReady`, `layoutGapsAtMerge`, `layoutGapsRiskAccepted`, `gateChecksumVerified`, `regulated`, `stalenessFlag`, `hasInfraTrack` and `hasMigrationTrack`; any flag not in the list is stored as a string (digit strings become numbers). Fixing it means touching a shared list that existing state files and checks may read as text.
3. **A dated feature slug is required.** `findInState` and `applyAdvance` match `feature.slug` or `feature.id` exactly; an undated slug gives "Feature not found" with no hint. It is an error-message and discoverability matter, not a data defect.

## Wider evidence (added 2026-12-21)

The same gap was seen at the test-plan and definition-of-ready gates: after `gate-advance ... test-plan-complete` the story stayed at `review`, and after `dor-signed-off` the stage stayed at its earlier value until the operator passed the stage by hand. The cause is the same single line of flow in `gateAdvance()`, so the defect is in all seven gates, not only definition-of-done. The owner answered confirmation C1 with "Wide ended for completeness", read by the orchestrating session as "widen it to all seven gates".

## Pinned stage for each gate and the evidence

The allow-list accepts two spellings for five gates. The pinned spelling is the one the harness's own readers use. Counts are from `.github/pipeline-state.json` on 2026-12-21 (stories, then features, at that stage value).

| Gate | Pinned stage | Where | Evidence |
|------|--------------|-------|----------|
| `discovery-approved` | `discovery` | `feature.stage` | The visualiser's stage list (`STAGES` in `dashboards/pipeline-viz.html`) has `discovery`, not `discovery-approved`; the integrity script's `VALID_FEATURE_STAGES` has `discovery` and rejects any other feature stage; 22 features sit at `discovery`, none at `discovery-approved`; the discovery skill says "set `stage: discovery`"; the journey sync maps this gate to `discovery`; the ils-s1 test calls it with `feature.stage=discovery` |
| `benefit-metric-active` | `benefit-metric` | `feature.stage` | Same lists; 4 features at `benefit-metric`; the benefit-metric skill says "set `stage: benefit-metric`"; ils-s1 uses `feature.stage=benefit-metric` |
| `definition-complete` | `definition` | `feature.stage` | Same lists; 48 features and 16 stories at `definition`; the definition skill says "set feature `stage: definition`" |
| `test-plan-complete` | `test-plan` | story `stage` | Same lists; 34 features at `test-plan`; the test-plan skill says "set `stage: test-plan`"; the only story anywhere at `test-plan-complete` is gasb-s1 itself, set by hand during this work and corrected back to `test-plan` |
| `dor-signed-off` (and alias `definition-of-ready`) | `definition-of-ready` | story `stage` | Same lists; 44 stories and 43 features at `definition-of-ready`; the definition-of-ready skill says "set `stage: definition-of-ready`"; no story is at `dor-signed-off`; the visualiser's board and its stage list use `definition-of-ready` |
| `branch-complete` | `branch-complete` | story `stage` | Gate name and stage are one word; 51 stories and 81 features; the branch-complete skill passes it |
| `definition-of-done` | `definition-of-done` | story `stage` | Gate name and stage are one word; 738 stories and 164 features; the visualiser's stage list and the delivery patterns note use it |

The longer spellings (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`) are gate names. None is in the integrity script's valid feature stage list, none is in the visualiser's stage list, and no feature in the state file sits at one; a story written at one would be shown with no label and no rank. They stay accepted when the caller names them, because the existing tests and documented calls do.

Why the three outer gates write the feature stage: they are feature-level gates (the allow-list lets them write `feature.<field>`), their skills set the feature stage, and the integrity script validates only the feature stage list. Writing it as `feature.stage` bumps the feature's `updatedAt`, which `advance()` already treats as the mark of a feature-level milestone, and creates no story record.

## What a call with no fields does after the change

Before: with no `field=value` at all, `advance()` returned its own usage text and exit 8 after validation had passed, and wrote nothing, at every gate. After: every gate has a stage to write, so a call that passes the earlier checks with no fields succeeds and writes the pinned stage. A call missing a positional argument still gets the usage text of `gate-advance` (the argument check runs first). This is an explicit acceptance criterion (AC2) and is listed as the revised C2 for the owner.

## Proposed fix (size)

In `cli-gate-advance.js`, one small pure helper (exported, for testing) takes the gate name and the caller's fields and returns the fields to hand to `advance()`: the caller's own fields, plus the gate's pinned stage field when none of the caller's fields is `stage` or `feature.stage`. A frozen table holds the seven entries. `gateAdvance()` calls it after validation passes and before `advance()`. About 25 lines in one source file, one new test file, one paragraph in `skills/definition-of-done/SKILL.md` and one usage line in `bin/skills` and in `cli-gate-advance.js`. A caller that names a stage takes the existing path unchanged, and a disallowed stage is still refused before anything is written.
