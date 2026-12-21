## Test Plan: Judge an added check with one of four fixed check types, and reserve the identifier prefix

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18b.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 1 (`review/gac-s18b-review-1.md`; 0 HIGH; 1-M1 and 1-M2 applied; 1-M3 is three owner questions).

Tests are specifications written before the code. Abbreviations: AC (Acceptance Criterion), UTF-8 (Unicode transformation format, 8 bit). Runner: `npm test` runs every `tests/check-*.js` file as plain Node. The file stays under about 30 seconds alone (expected under 3 seconds; the 1 MB cases build their text once).

**Proposed test file:** `tests/check-gac-s18b-added-checks.js` (new, plain Node, `assert`, a local `test` collector). It requires `src/enforcement/added-checks.js` and `src/enforcement/check-list.js`. Entries are written by hand in the shape gac-s18a returns (`name`, `stage`, `type`, `text`, `mode`, `message`). A helper `one(type, text, extra)` builds one entry at stage `definition`.

## AC Coverage

| AC | Description | Tests | Type |
|----|-------------|-------|------|
| AC1 | one result per entry of the stage, order, shape, no mutation | T1 to T7 | unit |
| AC2 | heading-present | T8 to T15 | unit |
| AC3 | text-present, literal | T16 to T20 | unit |
| AC4 | text-absent | T21 to T23 | unit |
| AC5 | field-filled | T24 to T35 | unit |
| AC6 | detail sentences | T36 to T40 | unit |
| AC7 | over 1 MB, non-string | T41 to T45 | unit |
| AC8 | cannot lower a platform result | T46, T47 | unit |
| AC9 | identifier builder and prefix | T48 to T54 | unit |
| AC10 | check list refuses the prefix | T55 to T58 | integration |
| AC11 | no code, no pattern, time | T59 to T62 | static, performance |

## Tests

**AC1.** T1: three entries for `definition` and two for `test-plan`, called for `definition`, return three results in file order, each with `id` and `name` equal to `org-check:<name>`, `result` one of `pass`, `fail`, `not-run`, `mode` the entry's own, `detail` null on pass. T2: called for a stage with none returns `[]`. T3: an empty list returns `[]`. T4: deep-frozen inputs (entries and text) do not throw and are unchanged (compared with a clone). T5: `mode` `block` and `warn` are carried through. T6: unknown stage name returns `[]`. T7: the returned array and objects are new each call.

**AC2.** T8 `# Security` passes for text `Security`; T9 levels 2 to 6 pass; T10 seven `#` do not count; T11 `#Security` (no space) fails; T12 case and surrounding spaces ignored (`##  security  ` passes for `Security`); T13 the words in body text only fail; T14 a longer heading (`Security considerations`) does not satisfy `Security`; T15 a heading inside a fenced code block passes (documents the author decision of review 1-M3b).

**AC3.** T16 present passes; T17 absent fails; T18 case sensitive (`todo` does not satisfy `TODO`); T19 `a.*b` is found only in text holding the characters `a.*b`, not in `axxb`; T20 `(` and `[` and `\` are literal and never throw.

**AC4.** T21 absent passes; T22 present fails; T23 the same literal rules as AC3 (`a.*b` is not found in `axxb`, so it passes).

**AC5.** T24 `**Service owner:** Dana` passes for `Service owner`; T25 label case and spaces ignored; T26 empty value fails; T27 `N/A`, `NA`, `None`, `TBD` in any case each fail (four cases plus lower case); T28 the placeholder with surrounding spaces fails; T29 no such line fails; T30 the label inside a heading or a bullet (not the `**x:**` form) fails; T31 the first occurrence is judged (empty first and filled second fails; filled first and empty second passes); T32 a value that merely starts with `None` (`None of the above`) passes (only the whole value is a placeholder); T33 a label that is a prefix (`Service`) does not match `Service owner`; T34 CRLF line endings are handled; T35 unicode text and label work.

**AC6.** T36 a failing heading check without a message gives `Missing heading: <text>`; T37 text-present `Text not found: <text>`; T38 text-absent `Text must not appear: <text>`; T39 field-filled `Field not filled in: <text>`; T40 a given message replaces the sentence and is returned unchanged (no markup added; the string `<b>` stays `<b>`).

**AC7.** T41 an artefact of 1048577 bytes returns `not-run` for every matching entry with the detail `Not judged: the artefact is over 1 MB.`; T42 exactly 1048576 bytes is judged; T43 the limit counts UTF-8 bytes, not characters (a 600000 character text of two byte characters is over); T44 a non-string artefact (number, null, buffer) throws `TypeError` with a fixed message that holds none of the artefact; T45 a non-string entry `text` does not occur (gac-s18a guarantees strings) and the function does not throw for an entry list of `undefined` (it throws the fixed `TypeError`).

**AC8.** T46: the exported function takes exactly three parameters (`length` 3) and the module exports no function that accepts a platform result. T47: a caller sketch (`platformFailures + results.filter(fail).length`) is never below `platformFailures` for any input (a sweep of the cases above).

**AC9.** T48 `buildOrgCheckId('security-section')` is `org-check:security-section`; T49 `ORG_CHECK_PREFIX` is `org-check:`; T50 throws for `gate:discovery`; T51 throws for an uppercase name, a one character name, a 41 character name and a name starting with a digit or hyphen; T52 throws for a non-string; T53 a name of exactly 2 and exactly 40 characters is accepted; T54 for every id of `governance/check-list.json`, `buildOrgCheckId` of its key part is never equal to it (the prefix differs).

**AC10.** T55: `checkList(root, list)` over a copy of the real list with one extra entry whose `id` is `org-check:x` returns an error containing `reserved`; T56: the real list returns no such error; T57: no id of the real `governance/check-list.json` begins `org-check:` (direct scan); T58: `node scripts/check-gate-list.js` exits 0 (child process, under 10 seconds expected; if it runs longer in the builder's timing it is split into its own file).

**AC11.** T59: the source of `src/enforcement/added-checks.js` calls `require` zero times and holds none of `eval(`, `new Function`, `new RegExp`, `RegExp(`, `setTimeout`, `Date.now`, `process.env`, `fetch`. T60: ten entries over a 1 MB artefact judged in under 100 milliseconds (best of five runs). T61: a regular expression literal is allowed (the test only fails on the listed words). T62: the module exports exactly `evaluateAddedChecks`, `buildOrgCheckId`, `ORG_CHECK_PREFIX` and `ADDED_CHECK_TYPES` (the four type names).

## Gaps

None. No layout, no adapter, no screen. The three author decisions of review 1-M3 are asserted as written (T15, T31, T41) and are open owner questions in the definition of ready.
