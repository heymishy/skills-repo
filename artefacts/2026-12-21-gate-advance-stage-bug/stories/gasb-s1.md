## Story: Every gate advance moves the story or feature to the gate's own pipeline stage

**Story ID:** gasb-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have each of the seven gate advances set the stage the pipeline already uses for that gate when the caller names no stage**,
So that **closing a gate needs one command and a story is never left at the previous stage after its artefact has been validated and recorded**.

## Benefit Linkage

**Metric moved:** Metric: separate `node bin/skills advance <feature> <story> stage=...` corrections needed after a gate advance. Today it is one per gate crossed that the caller forgot to name the stage on (every definition-of-done advance on the gates audit feature between 2026-12-17 and 2026-12-21, and the test-plan and definition-of-ready gate advances in the same period; the pointer is the gates audit feature's `dod/` folder, where the records show the stage being set by a separate call, and this feature's `reference/root-cause.md`; the count is an operator observation and is re-measured after the change by searching later `dod/` records for a separate stage call); the target is none.
**How:** After validation, sequencing and the field allow-list have passed, a gate that was given no `stage` adds its own pinned stage to the fields, so the validated fields and the stage are written together in the one atomic write that `advance()` already makes.

## Owner decision recorded

On 2026-12-21 the owner answered confirmation C1 (should the default be limited to the definition-of-done gate or cover all seven gates with the spellings pinned from the state file) with the words "Wide ended for completeness". The orchestrating session read this as "widen it to all seven gates". This story is written to that reading; nothing else is claimed as answered. Confirmations C2 to C6 were not answered separately, so the recommendations in `reference/owner-confirmations.md` stay as this story's default scope and are listed as unanswered in the definition of ready.

## Pinned stage for each gate

The stage each gate defaults to is the spelling the harness itself reads (the pipeline visualiser's stage list, the state integrity script's list of valid feature stages, the next-skill logic and the existing skill text), not the longer gate name. The evidence is in `reference/root-cause.md`.

| Gate | Written when no stage is named | Where it is written |
|------|-------------------------------|---------------------|
| `discovery-approved` | `discovery` | feature (`feature.stage`) |
| `benefit-metric-active` | `benefit-metric` | feature (`feature.stage`) |
| `definition-complete` | `definition` | feature (`feature.stage`) |
| `test-plan-complete` | `test-plan` | story (`stage`) |
| `dor-signed-off` and its alias `definition-of-ready` | `definition-of-ready` | story (`stage`) |
| `branch-complete` | `branch-complete` | story (`stage`) |
| `definition-of-done` | `definition-of-done` | story (`stage`) |

## Architecture Constraints

- Plain Node.js with no new dependency; no change to the validators in `src/enforcement/cli-outer-loop.js`, to `src/enforcement/gate-map.js`, to the per-gate allow-list or to `advance()`.
- The pipeline-state write stays the single atomic write in `advance()`; the gate adds a field to that one call and makes no extra write of its own (the journey sync's existing separate marker write is unchanged). The change is one small pure helper exported from `cli-gate-advance.js` (it returns the extra fields for a gate and the caller's fields) and one call to it, so the rule is testable for all seven gates without seven sets of artefact fixtures (ADR-011, architecture decision record 11, artefact-first: a change to enforcement code has this story; `gateAdvance` is called only from `bin/skills`, so no second caller can diverge).
- Line numbers matter: `governance/check-list.json` cites `src/enforcement/cli-gate-advance.js` at lines 99, 140, 157, 205, 210, 216 and 221 with the quoted text, and tests read those citations. No line may be inserted above line 221: the table and the helper go after the end of `gateAdvance()`, the one call replaces the argument of the existing `advance(...)` line without adding a line above 221, and the usage text edit stays on its own single line.
- A caller that names `stage` (in either spelling, or more than once, as the existing documented calls do) or `feature.stage` is never overridden and never given a second stage field; the existing allow-list keeps judging what was named.
- The journey sync after the advance is keyed on the gate name and is unchanged.
- Platform change policy: `src/enforcement/`, `skills/` and `bin/` change by pull request only.
- Public repository: wording in code, messages and artefacts stays generic.

## Dependencies

- **Upstream:** None
- **Decisions:** `decisions.md` and `reference/root-cause.md` in this feature folder.
- **Downstream:** every later story that crosses a gate with the command; the owner confirmations in `reference/owner-confirmations.md` decide the rest (C2 revised, C7 and C8 new).

## Acceptance Criteria

**AC1:** Given each of the seven gates and a valid artefact, When the gate advance is run with some `field=value` arguments and no `stage` or `feature.stage`, Then it exits 0 and the pinned stage from the table is written (the story's `stage` for the four story-level gates, the feature's `stage` for the three feature-level gates) together with the fields the caller named, with their usual coercions (`releaseReady` a boolean, counts numbers).

**AC2:** Given each of the seven gates and a valid artefact, When the gate advance is run with no `field=value` arguments at all, Then it exits 0 and writes the pinned stage, where today it exits 8 with the usage text of `advance` and writes nothing; a call missing a positional argument (feature slug, story, gate name or artefact path) still exits 8 with the usage text of `gate-advance`.

**AC3:** Given each of the seven gates (eight accepted names, counting the `definition-of-ready` alias), When the caller names `stage` in the short spelling, the long gate-name spelling, or both, Then the stage is written exactly as named, no pinned default is added and no field is written twice; and at the three feature-level gates, naming `feature.stage` is written to the feature as named with no default added. A caller who names only the short `stage` at a feature-level gate has it written to the story record, as `advance()` does today, and the feature stage is then left as it is: naming either `stage` or `feature.stage` suppresses the default, so the caller's choice is never second-guessed.

**AC3a:** Given a story-level gate (`test-plan-complete`, `dor-signed-off`, `definition-of-ready`, `branch-complete`, `definition-of-done`), When the caller names `feature.stage`, Then it is refused with exit 8 and the existing "does not write" message exactly as today, nothing is written, and the default does not turn that call into an accepted one.

**AC4:** Given each of the seven gates, When the caller names a stage the gate's allow-list does not accept, Then it exits 8 with the existing "does not write" message and nothing is written.

**AC5:** Given each of the seven gates, When the artefact is missing or fails validation, or (for the four gates with a sequencing rule: `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done`) the story is not yet at the state the rule needs, Then it exits non-zero and nothing is written, including the default stage, because the default is added only after the sequencing check, the allow-list check and the validation have passed.

**AC6:** Given a call that names a field outside the gate's allow-list, When the gate advance is run, Then it is refused exactly as today with nothing written; the default adds only the one stage field and widens no allow-list.

**AC7:** Given a feature-level gate (`discovery-approved`, `benefit-metric-active`, `definition-complete`) and an existing story id, When the default is applied with no other field, Then only the feature's `stage` and the feature's `updatedAt` change, no story record is created or edited, and the new stage value is one the state integrity script accepts for a feature (checked by AC8 and by the verification script).

**AC8:** Given the pinned values in the table, When they are compared with the pipeline visualiser's stage list and the integrity script's list of valid feature stages read from the repository at test time, Then every pinned value is in both lists.

**AC9:** Given every existing test file that calls `gateAdvance` or the `gate-advance` command (found by searching `tests/` at build time; at least `check-cdg7-gate-advance.js`, `check-gav-s1-gate-advance-validation.js`, `check-css-s1-gate-advance-integration.js`, `check-css-s3-last-synced-bookkeeping.js`, `check-css-s4-gate-vocabulary.js`, `check-ils-s1-inner-loop-record.js`, `check-pcr-s1-pipeline-state-scope.js`, `check-gac-s2-gates-view.js`, `check-gac-s10c2-web-modes.js`, `check-gac-s10a2-platform-floors-and-validator-settings.js` and `check-gac-s10c1b-cli-thresholds.js`) and every test that reads `governance/check-list.json` line citations (`check-gac-s1-check-list.js`, test T64 of `check-gac-s10c1b-cli-thresholds.js` and the others the search finds, with `scripts/check-gate-list.js`), and every test that reads `skills/definition-of-done/SKILL.md` (found by searching `tests/` for that path; among them `check-sri2-dod-entry-condition.js`, `check-sri3-dod-step6-gate.js`, `check-dvlg-s1-verification-strength-and-ui-gate.js`, `check-icf-s1-fix-pr-closes-issue.js` and `check-ilce-s1-pipeline-timings.js`, the last of which needs the `## State update` heading before the `pipeline-timings.jsonl` text and `startedAt` close to `appendTimingRecord`, so the new paragraph goes inside the existing state update section after those), When they run after the change, Then they all pass unchanged except one named assertion: test T59 of `check-gac-s10c1b-cli-thresholds.js` calls `gateAdvance` with no fields and compares the result to a no-field `advance` call (usage text); after the change the call carries the default stage, so that assertion is updated to compare with what `advance` returns for the defaulted fields and to keep asserting that nothing is written.

**AC10:** Given the definition of done skill and the command's usage text, When they are read, Then the skill's state update section shows the `gate-advance` call with the dated feature slug, says the gate sets the stage, and still lists `prStatus`, `releaseReady` and the other fields it writes; and the usage text of `bin/skills` and of `cli-gate-advance.js` says the gate's stage is written when none is named.

**AC11:** Given the new test file `tests/check-gasb-s1-gate-advance-stage.js`, When `npm test` runs, Then the file is picked up by `scripts/run-all-tests.js`, passes, and finishes in under 30 seconds on its own.

## Out of Scope

- A one-line note in each of the other six gate skills; it is proposed as owner item C7 in `reference/owner-confirmations.md`.
- Defaulting `dorStatus` at the definition-of-ready gate (C3).
- Storing `hasDesignSystemTrack` and similar flags as booleans in `advance` (C4).
- Accepting an undated feature slug or improving that error message (C5).
- Rewording CLAUDE.md (C6).
- Stopping a re-run of an earlier gate from moving a feature's stage back (C8): the default behaves like the explicit call it replaces.
- Making a no-field call refuse to create a story record for a mistyped story id; a story-level gate given a story id that does not exist already creates a record when fields are given (with a warning), and the default makes a no-field call do the same (see the revised C2).
- Any change to the story's `prStatus`, `health`, `releaseReady` or `blocker`, and any change to the allow-lists, validators or journey sync.

## NFRs

- **Security:** No new path, shell call or field name reaches the file system; the existing path and field guards in `advance()` stay in force, and the default values are fixed strings from a frozen table.
- **Performance:** Under 1 second for one call; no new file reads.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable for the widened scope. The owner confirmations C2 revised, C7 and C8 are unanswered and the definition of ready lists that as a warning; a different answer adds or removes work before the build.
