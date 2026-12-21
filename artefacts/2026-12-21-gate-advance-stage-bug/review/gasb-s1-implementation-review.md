# Implementation review: gasb-s1 every gate advance writes the gate's own pipeline stage

**Branch:** feature/gasb-s1 (builder commits 422606d92 test and 793ec62d2 feat; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Three LOW findings, one fixed by added tests and two accepted.

## Spec and quality

- The change is one frozen table and one pure helper `stageDefaultFields` placed after the end of `gateAdvance()` (below line 221), plus the single `advance(...)` line edited in place (it stays at its original line) and the usage text edited in place on one line. Nothing is inserted above line 221, so `governance/check-list.json` citations hold: `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` both exit 0.
- The default is added after the argument check, sequencing, the field allow-list and validation, and immediately before `advance()`. A disallowed stage, a disallowed field, unmet sequencing and a failed or missing artefact all return before it, so nothing is written (tests T4, T5s, T5v, T6; mutations M17, M18 and M23 below).
- A stage the caller names is never replaced or doubled: the helper returns the caller's own list when any field starts with `stage=` or `feature.stage=` (short spelling, long spelling, both, and `feature.stage`). An unknown gate adds nothing; the lookup uses `hasOwnProperty`, so names such as `constructor` add nothing (a gap in the original tests, closed by R1 below).
- Scope matches the DoR contract: `src/enforcement/cli-gate-advance.js`, `bin/skills` (usage line), one assertion region in `tests/check-gac-s10c1b-cli-thresholds.js`, `skills/definition-of-done/SKILL.md`, the new test file and the plan. No allow-list, validator, `advance()` or journey sync change.
- Every acceptance criterion (AC1 to AC11) has an assertion that really checks it. AC1 and AC2 are tested end to end for one gate of each kind (discovery-approved, test-plan-complete, definition-of-done) and for all eight gate names at the helper level, because the helper is the only place the table is consulted (the contract's design). AC8 reads both stage lists live.
- T59 of `tests/check-gac-s10c1b-cli-thresholds.js`: the change moves the `advance(...)` comparison inside the loop and builds its fields with `stageDefaultFields(row[0], [])`, so it still compares the exit code and stderr and still asserts the state bytes are unchanged. Name, count and order: the file still prints 76 passed, 0 failed with the T59 name unchanged.
- Skill wording: the added bullet in the state update section of `skills/definition-of-done/SKILL.md` is accurate and clear. It shows the call with the dated feature slug and the artefact path, says the gate writes the stage in the same atomic write, says naming `stage=` still works and is never replaced, and its list of allowed fields matches the allow-list for the gate (`dodStatus`, `prStatus`, `releaseReady`, `acVerified` and the rest, plus `health` from the any-gate list). It sits inside the existing State update section after the timings text, so the `ilce-s1` check is unaffected.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Runs |
|---|---|
| `tests/check-gac-s10c1b-cli-thresholds.js` (76 passed, 0 failed) | 21, 16 (builder measured 27) |
| `tests/check-gasb-s1-gate-advance-stage.js` | 1.7 (the file's own timer: 1.5) |

## Mutations (source restored with `git checkout -- <file>` and `git status --short` checked after each; run of `tests/check-gasb-s1-gate-advance-stage.js`)

| # | Mutation | Result | Killed by (first failing test; count where useful) |
|---|---|---|---|
| M1 | no default at all | killed | T1 (26 failures) |
| M2 | default added even when a stage is named | killed | T3 (11) |
| M3 | named-stage check ignores `feature.stage` | killed | T3 (4) |
| M4 | named-stage check ignores short `stage` | killed | T3 (10) |
| M5 | discovery-approved spelled `discovery-approved` | killed | T1 (8) |
| M6 | benefit-metric-active spelled long | killed | T1 (3) |
| M7 | definition-complete spelled long | killed | T1 (3) |
| M8 | test-plan-complete spelled long | killed | T1 (5) |
| M9 | dor-signed-off pinned to `dor-signed-off` | killed | T1 (3) |
| M10 | definition-of-ready alias pinned to `dor-signed-off` | killed | T1 (3) |
| M11 | branch-complete spelled `branch` | killed | T1 (3) |
| M12 | definition-of-done spelled `done` | killed | T1 (5) |
| M14 | default added for an unknown gate | killed | T6 unknown gate |
| M15 | table not frozen | survived the builder's tests; killed by added R4 | R4 |
| M16 | call site passes no default | killed | T1e (8) |
| M17 | default added before the allow-list check | equivalent mutant (the allow-list accepts the pinned stage at every gate, so no observable change) | none possible |
| M18 | default added before the sequencing check | equivalent mutant (sequencing never reads the field list) | none possible |
| M19 | lookup without `hasOwnProperty` (names like `constructor` get a default) | survived; killed by added R1 | R1 |
| M20 | default placed before the caller's fields | killed | T1 (9) |
| M21 | helper does not copy the caller list (alone) | equivalent mutant (`concat` copies) | none possible |
| M21 plus M22 | no copy and push onto the list | killed | T6 "does not change the caller list" |
| M23 | default written when validation fails (second `advance` call) | killed | T5v (missing artefact, nothing written) |
| M24 | exit code of the refusal for a field changed from 8 to 1 | killed | T3f (14) |
| M25 | exit code of the sequencing failure changed from 8 to 1 | killed | T5s (5) |
| M26 | named-stage check matches `stage=` anywhere in the text | survived; killed by added R2 | R2 |
| M27 | export wrapped in a pass-through function | equivalent mutant | none possible |
| M28 | discovery-approved default written as story `stage=` | killed | T1 (8) |
| M29 | test-plan-complete default written as `feature.stage=` | killed | T1 (5) |
| M30 | named-stage check matches the prefix `stage` (so `stagefoo=` counts) | survived; killed by added R3 | R3 |
| M31 | usage text in `bin/skills` loses the new words | killed | T10u |
| M32 | usage text in `cli-gate-advance.js` loses the new words | killed | T10u |
| M33 | skill bullet loses the artefact path argument | survived (the test checks phrases only, as the AC specifies) | see L3 |

M13 was an invalid scratch mutation and was not run. 31 mutations ran; 28 were killed (3 after added tests), 3 are equivalent mutants, 1 skill-text survivor is accepted (L3).

## Findings

- L1 (fixed): the original tests did not cover gate names inherited from `Object.prototype`, a stage named inside another field's value, a field that merely starts with `stage`, or the frozen table. Added R1 to R5 to the new test file (10 new assertions; 78 became 88 passing). M15, M19, M26 and M30 are now killed.
- L2 (accepted): `stageDefaultFields` is exported for the tests, as the contract designed; nothing else calls it.
- L3 (accepted): the skill wording is checked by phrases only (T10), so a change to the example call that keeps the phrases is not caught. The AC asks for phrases only.

## Controls

`tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` pass. `tests/check-gac-s10c1b-cli-thresholds.js` 76 of 76 twice. The new file 88 of 88. The working tree was clean after every mutation.
