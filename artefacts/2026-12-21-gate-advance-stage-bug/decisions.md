# Decisions: gate-advance stage bug

## Decision 1: root cause, a gate advance never writes a stage the caller did not name

**Date:** 2026-12-21
**Context:** nine definition-of-done gate advances in five days left the story at `branch-complete` until a separate `advance ... stage=definition-of-done` was run.
**Decision:** treat it as a gap in `gateAdvance()` for the definition-of-done gate, not as a validator or registry fault.
**Rationale:** reproduced on a scratch repository root: the gate validates, then passes only the caller's own fields to `advance()`. No gate adds a stage; `branch-complete` only works because its skill passes the stage on the command line. Details in `reference/root-cause.md`.

## Decision 2: default scope is the definition-of-done gate only

**Date:** 2026-12-21
**Context:** the same area has five more quirks and the other six gates could default their stage too.
**Decision:** gasb-s1 proposes the one-gate default and holds the other six gates unchanged; the wider choices are put to the owner in `reference/owner-confirmations.md` (items C1 to C6) and are not decided here.
**Rationale:** only for this gate are the gate name and the stage the skill sets the same word, so there is no vocabulary choice to guess. A caller that names a stage keeps working exactly as before and a disallowed stage is still refused, so scripted callers are unaffected.
**Status:** proposal; the owner's answers and sign-off are pending.
