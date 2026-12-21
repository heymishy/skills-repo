# Decisions: gate-advance stage bug

## Decision 1: root cause, a gate advance never writes a stage the caller did not name

**Date:** 2026-12-21
**Context:** nine definition-of-done gate advances in five days left the story at `branch-complete` until a separate `advance ... stage=definition-of-done` was run.
**Decision:** treat it as a gap in `gateAdvance()` for the definition-of-done gate, not as a validator or registry fault.
**Rationale:** reproduced on a scratch repository root: the gate validates, then passes only the caller's own fields to `advance()`. No gate adds a stage; `branch-complete` only works because its skill passes the stage on the command line. Details in `reference/root-cause.md`.

## Decision 2 (superseded by decision 3): default scope is the definition-of-done gate only

**Date:** 2026-12-21
**Context:** the same area has five more quirks and the other six gates could default their stage too.
**Decision:** gasb-s1 proposes the one-gate default and holds the other six gates unchanged; the wider choices are put to the owner in `reference/owner-confirmations.md` (items C1 to C6) and are not decided here.
**Rationale:** only for this gate are the gate name and the stage the skill sets the same word, so there is no vocabulary choice to guess. A caller that names a stage keeps working exactly as before and a disallowed stage is still refused, so scripted callers are unaffected.
**Status:** proposal; the owner's answers and sign-off are pending.

## Decision 3: the stage default is widened to all seven gates, with the spelling pinned from the repository's own vocabulary

**Date:** 2026-12-21
**Context:** asked whether confirmation C1 should stay at the definition-of-done gate only or widen to all seven gates with the spellings pinned from the state file, the owner answered "Wide ended for completeness"; the orchestrating session read that as widening to all seven. Other readiness work had also seen the test-plan and definition-of-ready gates leave the stage unmoved.
**Decision:** every gate adds its pinned stage when the caller names no `stage` or `feature.stage`: `discovery`, `benefit-metric` and `definition` as the feature stage, and `test-plan`, `definition-of-ready`, `branch-complete` and `definition-of-done` as the story stage. A named stage is never overridden. C2 is revised (a call with no fields now succeeds), C7 and C8 are new owner items, and C3 to C6 stay at their recommendations and unanswered.
**Rationale:** the longer gate names are not in the integrity script's valid feature stages or the visualiser's stage list, and no feature sits at one, so writing them would fail the integrity check or leave stories unlabelled; the short spellings are what the skills, the visualiser and the state file use. The evidence table is in `reference/root-cause.md`. The owner's words are recorded exactly and the widening is recorded as the orchestrating session's reading of them.
**Status:** the definition of ready is unsigned; the owner's sign-off is pending.
