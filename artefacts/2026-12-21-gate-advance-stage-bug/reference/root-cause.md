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

## Proposed fix (size)

In `gateAdvance()`, after validation has passed and before the call to `advance()`, when `gateName === 'definition-of-done'` and none of the caller's fields is `stage=...`, add `stage=definition-of-done` to the fields. Roughly five lines in one source file, one new test file, and one paragraph in `skills/definition-of-done/SKILL.md`. A caller that passes `stage` explicitly takes the existing path unchanged; a stage outside the allow-list is still refused before anything is written.
