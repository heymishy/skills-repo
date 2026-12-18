# Implementation review: gac-s10c2, apply an organisation's stricter stage modes on the web, never weaker than the platform's

**Reviewed commit:** 051e0b987 on `feature/gac-s10c2`. **Reviewer:** an independent review agent (separate from the builder). **Verdict:** PASS, no HIGH or MEDIUM findings.

**Scope checked:** `src/web-ui/modules/gate-check-results.js` (new `effectiveModeFor`, used by `runAndRecord`), the one-field edit to the second 422 body in `src/web-ui/routes/journey.js` (definition of ready now carries `mode: 'block'`), the four warn-stage notes in `governance/check-list.json`, the 53 tests in `tests/check-gac-s10c2-web-modes.js`, and the one pinned-string edit in `tests/check-gac-s4-web-check-results.js`. On the unmutated tree the story test passed 53 of 53, `tests/check-gac-s4-web-check-results.js` 76 of 76, `tests/check-gac-s1-check-list.js` 56 of 56, and `node scripts/check-gate-list.js` reported OK (124 entries match the sources). `git status` was clean after every mutation run and at the end.

**Contract touchpoints:** the diff touches only the contracted files (gate-check-results.js, journey.js second 422 body, check-list.json notes, the new test) plus the plan artefact and the one pinned-string edit. `platform-floors.js`, `products.js` and the command line are unchanged; AC10 (command line unaffected) is a guard that still passes.

**Deviation judged:** `tests/check-gac-s4-web-check-results.js` changed its AC3 assertion from `/check-modes/` to `/modes file could not be read/`. The old string came from the modes reader's own problem text; the story (AC6) now requires the detail to begin with the text of the `modes-unreadable` notice from the resolver, which does not contain that string. The edit follows the story and keeps the test asserting that the modes file was the stated reason. Accepted.

**Behaviour checked against the ACs:** with settings present the mode is `settings.modes[stage]` (the resolver already took the stricter of the two, so an organisation cannot weaken a platform block, AC5); with no settings the one modes reader is used (AC7, AC11); the same value feeds the saved rows, the outcome and the 422 body (AC8, AC14); the problem sentence comes from the `modes-unreadable` notice (AC6); definition of ready refuses from the second call regardless of mode and the body gains `mode: 'block'` while keeping `exitCode` and `gateName` (AC4); two tenants do not leak modes (AC3, N2); the check list notes name the organisation block route and `check-gate-list` passes (AC12).

## Mutation checks (each source file restored after each run)

| Mutation | Result | Tests that failed |
|---|---|---|
| M1 ignore `rules.settings.modes` (always the modes reader) | killed | T1 to T5, T10, T14 to T21, T27, T28, T30, T44, T31, T32, T42, T46, T49, N1, N3 (and one s4 test) |
| M2 outcome mode taken from the platform modes file when it says block, rows from settings | killed | T46, N1 |
| M3 problem sentence from the modes reader, not the notice | killed | T14 to T21, T27, T42, T46, N1 (and one s4 test) |
| M4 no settings returns warn without reading the modes file | killed | T46 only |
| M5 (a no-op edit that did not change behaviour, so equivalent) | killed incidentally | T46, N1 (not counted as a real mutation) |
| M6 remove `mode: 'block'` from the definition of ready 422 body | killed | T22, T23, N3 |
| M7 modes file read again even when settings are present | killed | T46, N1 |
| M8 notice text dropped (problem null) | killed | T14 to T21, T27, T42 (and one s4 test) |
| M9 first 422 body says `mode: 'warn'` | killed | T1, T14 to T21, T44, T45, T31, N3 |
| M10 organisation mode inverted (block becomes warn) | killed | 34 tests including T1 to T6, T8, T10, T22, T23, T35 to T38, N1, N3 |
| M11 fallback with no settings always block | killed | T46 only |
| M12 organisation note removed from the check list | killed | T43 |
| M13 effective mode cached in a module variable across tenants | killed | T3, T4, T9, T14, T15, T27, T29, T35 to T38, T42, T46, N2 |
| M14 definition of ready second call gated on the stage mode being block | killed | T7 |
| M15 rows not saved when the stage blocks and a check failed | killed | T2, T3, T4, T6, T8, T10, T14 to T23, T27, T28, T35, T36, T38, T42, T44, T45, N3 |

Survivors: none. Two process notes: a first M12 attempt did not apply (multi-line sed on a CRLF file), and a first M14 attempt did not apply; both were re-run with a single-line replacement and killed. M5 as written was a behaviour-neutral edit, so it is reported as equivalent, not as evidence.

## Findings

- LOW: the no-settings fallback branch of `effectiveModeFor` (modes read from the modes file when `rules.settings` is null) is pinned only by T46 (and N1 for the no-re-read property). Mutations M4 and M11 (fallback always warn, fallback always block) were killed by T46 alone; the AC11 tests (T35 to T38) pass through the full resolver, so they never reach the fallback. The behaviour is correct and T46 does fail on both, but a second behavioural test through the fallback (for example a modes file with discovery block and no settings) would give it a redundant guard. No action required.
- LOW: M2 and M7 (re-reading the modes file despite settings) are caught only by the read-count checks (T46, N1), because the shipped modes file and the test settings agree in most rows. This is acceptable as the story's one-source rule is exactly a read-count property.
- LOW: the four warn-stage notes in `governance/check-list.json` now repeat the same added sentence; T43 pins it per stage. Correct, and the check list pins quoted line numbers in `journey.js` and `gate-check-results.js` (checked by T40), so an unrelated edit above them breaks the check, as before this story.
- LOW (process): `gate-check-results.js`, `journey.js` and `check-list.json` have CRLF line endings; programmatic edits must keep them (single-line `sed` replacements preserved them here).

No fixes were required, so no tests were added and no mutation re-run after fixes was needed.
