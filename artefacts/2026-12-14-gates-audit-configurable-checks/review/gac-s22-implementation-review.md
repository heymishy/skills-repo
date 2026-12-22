# Implementation review: gac-s22 the pipeline state integrity script rejects a bad gateChecks record (rule C30)

**Branch:** feature/gac-s22 (builder commits 4e3e1ea0d red tests, 3fa19c0b8 plan, c5dc8d814 the rule; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Two LOW findings accepted (stricter than the schema in two narrow cases) and one LOW finding fixed by added tests (ten surviving mutants on the date-time checks and the empty hash).

## Spec and quality

- Scope matches the DoR contract: `git diff origin/master...HEAD` touches exactly three files, `scripts/check-pipeline-state-integrity.js`, `tests/check-gac-s22-state-integrity-gatechecks.js` and `artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s22-plan.md`. The schema, `cli-gate-advance.js`, `cli-advance.js`, `.github/pipeline-state.json` and every existing test are untouched. The script edit is 159 insertions and 3 deletions (the same count with `--ignore-cr-at-eol`), the file keeps its CRLF endings, so there is no whole-file line-ending noise.
- The rule is read against the real subschema (identical in flat and epic-nested stories): required `ranAt`, `ruleVersion`, `actor`, `checks`; optional `ruleFile` of exactly `source` (`working-copy`) and `hash`; check items exactly `name` and `result` (pass, fail, not-run); no extra keys at the entry, ruleFile or item level. The owner-signed bounds (8 entries; gate name 1 to 64 and not `__proto__`, `constructor`, `prototype`; ruleVersion 1 to 64; actor at most 100; hash 1 to 128; 50 checks; check name 1 to 100) are all enforced and each is tested at its edge.
- The call sits before the testPlan early return in `checkStory`, so every story, flat or nested, is judged. A story with no `gateChecks` returns no findings. Keys are read with `Object.keys` and `hasOwnProperty` only.
- Severity: findings are level `fail`, code `C30`, so the script exits 1 like C15 to C29. The script is in `GRANDFATHER_LIST` of `scripts/run-all-tests.js` (line 52), so a C30 finding fails the same job as the others.
- Probed with a COPY of the script in a temporary folder (35 time and field probes): 30 February, 31 April, 2027-02-29 and 1900-02-29 refused; 2028-02-29 and 2000-02-29 accepted; hour 24, minute 60, second 60, month 0, day 0, missing zone, offset hour 24 and offset minute 60, lower case t or z, and a trailing newline all refused; offset forms such as +10:00 accepted; actor empty or `unknown` and ruleFile hash `none` (values the real writer can produce) accepted; result `PASS`, `passed`, null refused.
- No echo: every message is a fixed sentence plus the feature slug, story id and a gate name cut to 40 printable ASCII characters. Probes with an escape sequence in ranAt, actor, ruleVersion, check name, result, hash, ruleFile source and an extra key at two levels put nothing from those values in the output. Gate names holding escape sequences, a newline, a NUL, a right-to-left mark, 5000 characters, 30 emoji and 70 accented letters were shown with `?` for unusual characters and cut at 40; the output held no control character and no ESC.
- The real state passes (943 stories, 0 fail, 167 self-tests); the real entries holding gateChecks (actor Hamish) pass (test T7). The 20 new inline self-tests assert real outcomes (counts of findings, level, no echo of a planted value, name cut), not tautologies.
- The new test file has no comparison with origin/master and no git call; its only timing is a 60 s child-process timeout (a hang guard).

## Timings (milliseconds, wall time alone, with Node start-up, Windows)

| File | Time |
|---|---|
| `tests/check-gac-s22-state-integrity-gatechecks.js` (94 passed after additions; 78 as built) | 1700 (own timer 1.5 to 1.6 s) |
| `tests/check-gac-s17a-record-checks.js` (43 passed) | 4057 |
| `tests/check-bfl-s2-real-ci-failures.js` (9) | 1217 |
| `tests/check-shr1-schema-harness.js` (11) | 819 |
| `tests/check-b3-boolean-coercion.js` (21) | 271 |
| `tests/check-wfe-s1-complete-feature-entries.js` (7) | 384 |
| `tests/check-tst-s1-baseline-triage.js` (19) | 361 |
| `tests/check-gasb-s1-gate-advance-stage.js` (88) | 967 |
| `tests/check-gac-s1-check-list.js` (56) | 4511 |
| `scripts/check-gate-list.js` (124 entries match) | 370 |

All of these exit 0, and `node scripts/check-pipeline-state-integrity.js` exits 0 on the real state.

## Mutations

Method: each mutation changed only the C30 code in a copy written over `scripts/check-pipeline-state-integrity.js`, the new test file was run, then the script was restored with `git checkout -- scripts/check-pipeline-state-integrity.js`. Because the script's own self-tests also abort the run when a mutant breaks them, every mutation was run a second time with the self-test failures silenced (the "external" run), so the table shows what the test file kills by itself. 67 mutations ran. The helper scripts were `gac-s22-mutate.js` and `gac-s22-probe.js` in the scratchpad folder (not committed).

| Group | Mutations | Result with the 78 tests as built | Killing tests (external run) |
|---|---|---|---|
| Bounds off by one, both ways: entries 8 (M01, M02), gate name 64 (M03, M04), version 64 (M05, M06), actor 100 (M07, M08), hash 128 (M09, M10), checks 50 (M11, M12), check name 100 (M13, M14) | 14 | all killed | T12/T68, T1 to T5 (the boundary record), T17, T41, T45/T74, T51, T55, T63 |
| Reserved names allowed in turn (M15 to M17), empty name (M18), name check reduced to length only (M57) | 5 | all killed | T14, T13, T15, T16 |
| Result enum: passed added (M19), case-insensitive (M20), check removed (M21), not-run dropped (M22) | 4 | all killed | T26, T27, T26 to T30, T64 |
| Date-time: day-in-month check removed (M23), leap year never (M25), hour 24 (M27), month 13 (M30), fraction digits limited (M67) | 5 | killed | T37, T1 to T5, T38, T36 |
| Date-time: leap year always (M24), century rule dropped (M26), minute 60 (M28), second 60 (M29), zone optional (M31), offset hour (M32), offset minute (M33), day 0 (M34), end anchor (M66) | 9 | SURVIVED | added TR1 to TR12 (below) |
| Keys: entry unknown keys (M35), ruleFile unknown keys (M37), item extra key (M39) | 3 | killed | T25/T74, T48, T58 |
| Keys: entry required keys not required (M36), ruleFile missing hash (M38), item missing name (M40) | 3 | survived: equivalent mutants (the later type checks refuse an undefined value anyway) | none possible |
| Check item name unbounded (M41), empty item name (M42), array not required (M64), item not-object check removed (M65) | 4 | killed | T61 to T63, T62, T52 to T57 |
| Non-object record allowed (M43), array record allowed (M44), entry non-object check removed (M45) | 3 | killed | T8 to T11, T10, run-wide crash |
| Echo: message with the raw value (M46), cut 40 to 400 (M47), control characters kept (M48), newline kept (M49) | 4 | all killed | T65, T66, T69, T67 |
| Only flat judged (M50), only nested judged (M51), call after the testPlan early return (M52) | 3 | all killed | T8 onwards (nested and flat rows) |
| Level warn (M53), code renamed (M54), no-gateChecks story flagged (M55), only first entry reported (M56) | 4 | all killed | rows of Groups B to D, T68 |
| Actor not text (M58), ruleVersion number allowed (M59), empty ruleVersion (M60), ruleFile source unchecked (M62), ruleFile required (M63) | 5 | all killed | T43/T44, T39/T42, T40, T49, run-wide |
| Empty ruleFile hash allowed (M61) | 1 | SURVIVED | added TR15 |

Result: 67 mutants; in the external run 54 were killed by the tests as built, 3 survived as equivalent mutants (M36, M38, M40) and 10 survived for real (M24, M26, M28, M29, M31, M32, M33, M34, M61, M66). After the additions all 10 are killed (TR1 and TR2 for M24, TR2 for M26, TR7 for M28, TR8 for M29, TR9, TR10, TR11, TR6, TR15, TR12). The exit code is carried by the finding level, which M53 covers. The tree was clean after every mutation (the only change left is the intended test additions, committed with this record).

## Findings

- L1 (fixed): the built tests did not cover the calendar and clock parts of ranAt beyond 30 February, hour 24 and month 13, nor an empty ruleFile hash. Added a group R of 16 rows (R1 to R16, shown as TR1 to TR16 in output): 2027-02-29 and 1900-02-29 refused, 2028-02-29 and 2000-02-29 accepted, 31 April, day 00, minute 60, second 60, no zone, offset hour 24, offset minute 60, trailing newline refused, `-05:30` and the last second of a year accepted, empty hash refused, ruleFile lacking source refused. The file went from 78 to 94 tests, 94 passing, 1.6 s. This is a reviewer addition, beyond the 78 planned tests, not a change to the DoR contract scope (still the same three files).
- L2 (accepted): the actor length is counted in UTF-16 units, the schema's `maxLength` counts code points, so an actor of 100 emoji (200 units) would be refused by the rule though the schema allows it. The real writer takes an operating system user name, so this cannot occur in practice. Fix if wanted: count `[...v].length`.
- L3 (accepted): the rule is stricter than the schema's `date-time` format in two narrow ways: lower case `t` and `z` are refused, and a fraction of more than nine digits is refused (the real writer uses `toISOString`, so neither occurs). Seconds of 60 (leap second) are also refused. Nothing the writer can produce is refused.
- L4 (note): three mutants (M36, M38, M40, a missing required key) are equivalent only because the type checks that follow also refuse an undefined value; the "missing key" message sentence is still reached through the key-count check for entries.

## Could not be run

CI (the GitHub Actions run of `scripts/run-all-tests.js`), the real `gate-advance` writing a record, and the full `npm test` (forbidden for this work). The check was done by reading how `GRANDFATHER_LIST` runs the script and by running the script and the listed tests alone.
