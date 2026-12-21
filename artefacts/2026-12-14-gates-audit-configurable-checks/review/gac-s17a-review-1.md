# Review Report: Record each check's result in the repository when the command line passes a stage - Run 1

**Story reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md`
**Date:** 2026-12-21
**Categories run:** A, B, C, D, E, F, G, H (F, G, H not applicable: the story's tests do not require `routes/journey`, `routes/skills` or `routes/journeys`)
**Reviewer note:** The reviewer is the same AI session that wrote the story, so this is not an independent review. The check was made against the code in this worktree (master at e36b672b9): `src/web-ui/routes/gates.js`, `modules/gate-check-results.js`, `modules/gates-svg.js`, `modules/product-rollup.js`, `adapters/pipeline-state-fetch-adapter.js`, `routes/journey.js`, `routes/skills.js`, `src/enforcement/cli-gate-advance.js`, `cli-advance.js`, `.github/pipeline-state.schema.json` and the platform's own `.github/pipeline-state.json`.
**Outcome:** PASS WITH ONE HIGH FINDING FIXED (the HIGH finding is applied to the story and re-reviewed in run 2)

Terms: AC means acceptance criterion; GWT means Given/When/Then; ADR means architecture decision record; MC-SEC-01 is the mandatory security constraint that no user or tenant text reaches a page unescaped.

## HIGH findings - must resolve before /test-plan

- **[1-H1]** C (AC quality) - AC7's second clause ("given the story cannot be found for the record ...") described a state that cannot be reached: `gate-advance` finds the story in the advance, which fails first with a non-zero code and writes nothing, so the record step never runs for a missing story. A criterion no test can reach is not testable. Fix: replace the clause with a reachable second failure (the state file turned into invalid JSON between the advance and the record). Applied.

## MEDIUM findings - resolve or acknowledge in /decisions

- **[1-M1]** C - AC2 said the stage fields are "exactly what they were before this story" with no baseline a test can compare to. Fix: every other field equals what `advance` alone writes for the same call, with the expected state computed by applying `advance` to a copy. Applied.
- **[1-M2]** D - nothing said where the `actor` comes from, so a builder would invent it, and the schema warns against full names and email addresses in sign-off fields. Fix: the operating system user name, or `unknown`; recorded as owner confirmation C3. Applied.
- **[1-M3]** B - two commands writing the state file at the same moment can lose a write; the advance has the same limit today. Fix: stated in Out of Scope so it is not read as a missed requirement. Applied.

## LOW findings - note for retrospective

- **[1-L1]** D - the gate name is the key, and the definition of ready gate has two spellings (`dor-signed-off`, `definition-of-ready`); gac-s17b lists both as accepted. No change needed here.

## What was verified and holds

- `gate-advance` leaves the state untouched on a failed validation (`cli-gate-advance.js`, the `valResult.exitCode !== 0` return) and the validators return `checks` (`cli-outer-loop.js` `withChecks`); results are `pass`, `fail` and `not-run`, so AC1 and AC3 match the real values.
- `advance()` writes with a temporary file and a rename and refuses `__proto__`, `constructor` and `prototype` (`cli-advance.js`), so reusing its module is possible.
- The sentence "A gate writes only its own fields" is in `governance/check-list.json` (line 3421), in `routes/gates.js` Limits (line 131) and in `tests/check-gac-s2-gates-view.js` (lines 179 and 497); AC9 is justified and the three places are in the touchpoints.
- The schema defines a story shape twice (`features[].stories[]` and `features[].epics[].stories[]`); AC1 names both.
- The platform's own state file is 2.4 million bytes; a bounded record (newest run of each gate) is the right size choice (owner confirmation C2 asks for it).

## Scores

| Criterion | Score | Pass/Fail |
|-----------|-------|-----------|
| Traceability | 5 | PASS |
| Scope integrity | 4 | PASS |
| AC quality | 3 | PASS |
| Completeness | 4 | PASS |
| Architecture fit | 5 | PASS |

## Verdict

PASS WITH ONE HIGH FINDING FIXED (the HIGH finding is applied to the story and re-reviewed in run 2)
