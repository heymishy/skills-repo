## Story: A definition-of-done gate advance moves the story to the definition-of-done stage

**Story ID:** gasb-s1
**Track:** short

## User Story

As a **platform owner**,
I want to **have the definition-of-done gate advance set the story's stage to `definition-of-done` itself**,
So that **closing a story needs one command and a story is never left at `branch-complete` after its definition of done has been validated and recorded**.

## Benefit Linkage

**Metric moved:** Metric: separate `node bin/skills advance <feature> <story> stage=definition-of-done` corrections needed after a definition-of-done gate advance. Today it is one per story (nine of nine stories between 2026-12-17 and 2026-12-21; the nine definition-of-done records are listed in the gates audit feature's `dod/` folder and in `decisions.md` of this feature); the target is none.
**How:** When the caller names no `stage` field, the definition-of-done gate adds `stage=definition-of-done` after the artefact has passed validation, so the validated fields and the stage are written together in one atomic write.

## Architecture Constraints

- Plain Node.js with no new dependency; no change to the validators in `src/enforcement/cli-outer-loop.js` and no change to `src/enforcement/gate-map.js`.
- The pipeline-state write stays the single atomic write in `advance()`; the gate adds a field to the call, it does not write the file a second time (ADR-011, architecture decision record 11, artefact-first: a change to enforcement code has this story; `gateAdvance` is called only from `bin/skills`, so no second caller can diverge).
- A `stage` field named by the caller is never replaced and never duplicated; the existing per-gate allow-list in `cli-gate-advance.js` keeps judging it.
- Platform change policy: `src/enforcement/` and `skills/` change by pull request only.
- Public repository: wording in code, messages and artefacts stays generic.

## Dependencies

- **Upstream:** None
- **Decisions:** `decisions.md` and `reference/root-cause.md` in this feature folder.
- **Downstream:** every later story that closes with the definition-of-done gate; the owner confirmations in `reference/owner-confirmations.md` decide whether the other six gates follow.

## Acceptance Criteria

**AC1:** Given a story at stage `branch-complete` with `prStatus` merged and a definition-of-done artefact that validates, When `gate-advance ... definition-of-done <artefact> dodStatus=complete acVerified=3 releaseReady=true` is run with no `stage` field, Then it exits 0, the story's `stage` is `definition-of-done`, `dodStatus` is `complete`, `acVerified` is the number 3 and `releaseReady` is the boolean `true`.

**AC2:** Given the same story and artefact, When `gate-advance ... definition-of-done <artefact>` is run with no `field=value` arguments at all, Then it exits 0 and the story's `stage` is `definition-of-done`, where today it exits 8 with the usage text of `advance` and writes nothing.

**AC3:** Given the same story and artefact, When the call names `stage=definition-of-done` itself, Then it exits 0, the story's `stage` is `definition-of-done`, and the story's `stage` is set once, with no second or conflicting write.

**AC4:** Given the same story and artefact, When the call names a `stage` other than `definition-of-done`, such as `stage=branch-complete`, Then it exits 8 with the existing "does not write" message and the story is unchanged; a stage the caller names is never overridden.

**AC5:** Given a definition-of-done artefact that fails validation, or a story whose `prStatus` is not `merged`, When the gate advance is run with no `stage` field, Then it exits non-zero and the story's `stage` is unchanged, because the default is added only after validation and the sequencing check pass.

**AC6:** Given the six other gates (`discovery-approved`, `benefit-metric-active`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`), When any of them is run with a valid artefact and no `stage` field, Then no `stage` is written, exactly as today, and the fields written are exactly those the caller named; each gate's own stage value is still written when the caller names it. The default is a single condition on the gate name, so the new test checks it end to end for `branch-complete`, `dor-signed-off` and `discovery-approved` and the verification script checks the rest by reading the code.

**AC7:** Given the definition of done skill, When its state update section is read, Then it shows the `gate-advance` call for the definition-of-done gate with the dated feature slug, says the gate sets `stage`, and still lists `prStatus`, `releaseReady` and the other fields it writes.

**AC8:** Given the new test file `tests/check-gasb-s1-gate-advance-stage.js` exists and `npm test` picks it up, and the existing tests for `gate-advance` (`check-cdg7-gate-advance.js`, `check-gav-s1-gate-advance-validation.js`, `check-css-s1-gate-advance-integration.js`, `check-ils-s1-inner-loop-record.js`, `check-css-s3-last-synced-bookkeeping.js`, `check-css-s4-gate-vocabulary.js`) and the state integrity script, When they run after the change, Then they all pass unchanged and the new file passes.

## Out of Scope

- Making the other six gates set their stage by default; that choice is in the owner confirmations and AC6 holds today's behaviour until it is made.
- Defaulting `dorStatus` at the definition-of-ready gate.
- Storing `hasDesignSystemTrack` and similar flags as booleans in `advance`.
- Accepting an undated feature slug.
- Rewording the usage message `gate-advance` shows when no fields are given at the other six gates.
- Odd `stage` inputs beyond the existing allow-list (an empty value or a repeated `stage` argument keep their present behaviour).
- Any change to the story's `prStatus`, `health`, `releaseReady` or `blocker`.

## NFRs

- **Security:** No new path, shell call or field name reaches the file system; the existing path and field guards in `advance()` stay in force.
- **Performance:** Under 1 second for one call; no new file reads.

## Complexity Rating

**Rating:** 1
**Scope stability:** Stable for the default scope; the owner confirmations in `reference/owner-confirmations.md` are unanswered, and the definition of ready lists that as a warning. A different answer changes AC6 and adds work before the build.
