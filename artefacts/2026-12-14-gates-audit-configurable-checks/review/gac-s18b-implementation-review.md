# Implementation review: gac-s18b judge an added check with four fixed check types, and reserve the org-check: prefix

**Branch:** feature/gac-s18b (builder commits 57ad105bd test and 5189d0c63 feat; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Five LOW findings, one fixed by added tests and four accepted or passed on to later stories.

## Spec and quality

- Scope matches the DoR (definition of ready) contract. `git diff origin/master...HEAD` touches exactly four files: the new `src/enforcement/added-checks.js`, one refusal block in `src/enforcement/check-list.js`, the new test file and the plan. `cli-outer-loop.js`, `governance/check-list.json` and `scripts/check-gate-list.js` are not edited.
- Every acceptance criterion (AC1 to AC11) has an assertion that really checks it. AC1 shape, order, other stages and frozen inputs: T1 to T7. AC2: T8 to T15. AC3: T16 to T20. AC4: T21 to T23. AC5: T24 to T35. AC6: T36 to T40. AC7 (1048576 boundary, UTF-8 bytes, non-string): T41 to T45. AC8: T46, T47. AC9: T48 to T54. AC10: T55 to T58. AC11: T59 to T61.
- The module is pure: it has no `require`, file, network, clock or environment use. `Buffer.byteLength` is a global and does no input or output. T59 scans the source for `require(`, `eval(`, `new Function`, `new RegExp`, `RegExp(`, clock and environment words, and mutation M47 (a `require` added) is killed by it. The only regular expressions are two fixed literals (name shape and heading line); text from an entry is only used in `includes`, `startsWith`, `indexOf` and trimmed lower-case equality.
- Text is always literal. Probed with `a+b(c`, `(?:`, `[`, `\`, `(a+)+$`, newlines, unicode, a 200000 character text, `__proto__`, `constructor` and `toString` as text, heading and label: nothing throws, nothing is read as a pattern (R9, R10 added).
- An added check can only add strictness: the function takes three parameters and no platform result, each entry's result is `pass`, `fail` or `not-run`, and the results are new objects (T7). Over 1 MB gives `not-run` with the stated detail and never a failure (T41 to T43, R3, R4). The shortcut that skips the byte count for texts of up to a third of the limit in characters is correct, since UTF-8 gives at most three bytes per UTF-16 unit; boundary checked exactly with three-byte and four-byte characters (R3, R4).
- Identifier collisions: the name pattern excludes the colon, so `org-check:<name>` can never equal a platform identifier of the form `gate:...` (T50, T54). `checkList` refuses any id beginning `org-check:` with a message holding the word `reserved` (T55, R12); the real list is valid and `node scripts/check-gate-list.js` exits 0 (T56 to T58).
- Owner answers hold: label compare ignores case and surrounding spaces and judges the first line with that label (T25, T31); a heading inside a fenced code block counts (T15); over 1048576 UTF-8 bytes gives not-run with the stated detail.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Run |
|---|---|
| `tests/check-gac-s18b-added-checks.js` (builder 62 tests; now 74) | 4.2 |
| `tests/check-gac-s1-check-list.js` (56 passed, 0 failed) | 14.7 |
| `node scripts/check-gate-list.js` (124 entries match) | 0.9 |

AC11 timing: ten entries over a 1 MB artefact took 73.7 ms on the first call in a fresh process (reviewer probe) and 20 ms best of five in the test (see L2).

## Mutations (source restored with `git checkout -- <file>` after each; `git status --short` showed only the reviewer's own uncommitted test file; run of `tests/check-gac-s18b-added-checks.js`)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | heading match case-sensitive | killed | T12 |
| M2 | heading level any number of hashes | killed | T10 |
| M3 | heading level up to 5 only | killed | T9 |
| M4 | heading space after hashes optional | killed | T11 |
| M5 | heading matches by containing the text | killed | T12 (2) |
| M6 | heading not trimmed | killed | T12 |
| M7 | label side not trimmed | killed | T12 (2) |
| M8 | text-present inverted | killed | T1 (10) |
| M9 | text-absent inverted | killed | T21 (4) |
| M10 | text-present case-insensitive | killed | T18 |
| M11 | text-absent case-insensitive | killed | T23 |
| M12 | text-absent fails on an empty artefact | survived; killed by added R1 | R1 |
| M13 | field value not trimmed | killed | T26 (4) |
| M14 | field judges the last occurrence | killed | T31 |
| M15 | field accepts an empty value | killed | T26 (3) |
| M16 | placeholder compare case-sensitive | killed | T27 (2) |
| M17 | placeholder list missing tbd | killed | T27 (2) |
| M18 | placeholder list missing na | killed | T27 |
| M19 | field line may contain `**` anywhere | equivalent mutant (the label slice then cannot match) | none possible |
| M19b | field line trimmed at the start | survived; killed by added R2 | R2 |
| M20 | field label matched by prefix | killed | T33 |
| M21 | heading in a fenced block not counted | killed | T15 |
| M22 | over-limit test `>=` | killed | T42 |
| M23 | limit plus one | killed | T41 |
| M24 | limit counts characters | killed | T43 |
| M25 | shortcut divisor 2 instead of 3 (misses three-byte text) | survived; killed by added R3 | R3 |
| M26 | oversize detail sentence changed | killed | T41 |
| M27 | oversize gives fail | killed | T41 (2) |
| M28 | pattern built from the text | killed | T19 (4) |
| M29 | prefix `org-check-` | killed | T1 (4) |
| M30 | name shape allows colon | killed | T50 |
| M31 | name shape allows upper case | killed | T51 |
| M32 | name maximum 41 | killed | T51 |
| M33 | name minimum 1 | killed | T51 |
| M34 | name pattern not anchored at the end | killed | T50 (2) |
| M35 | name differs from id | killed | T1 |
| M36 | detail non-null on a pass | killed | T1 |
| M37 | message ignored | killed | T40 |
| M38 | empty message honoured | survived; killed by added R5 | R5 |
| M39 | unknown type passes | survived (no test); killed by added R6 | R6 |
| M40 | unknown type fails | survived (no test); killed by added R6 | R6 |
| M41 | stage filter removed | killed | T1 (4) |
| M42 | input entries mutated | killed | T4 |
| M43 | mode forced to warn | killed | T5 |
| M44 | non-string artefact tolerated | killed | T44 |
| M45 | non-list entries tolerated | killed | T45 |
| M46 | CRLF not handled | killed | T34 |
| M47 | a `require` added | killed | T59 |
| M48 | result order reversed | killed | T1 (2) |
| M49 | type list loses one | killed | T62 |
| M50 | type list not frozen | survived; killed by added R7 | R7 |
| M51 | text-present sentence changed | killed | T37 |
| M52 | field sentence changed | killed | T39 |
| M53 | label end found by last marker | survived; killed by added R8 | R8 |
| C1 | check-list refusal removed | killed | T55 |
| C2 | refusal only for ids beginning `org-check:x` | survived; killed by added R12 | R12 |
| C3 | refusal for `org-check` without colon | survived; killed by added R12 | R12 |
| C4 | message loses the word reserved | killed | T55 |
| C5 | message loses the id | killed | T55 |
| C6 | refusal made unreachable by clearing errors after the early return | equivalent mutant (the list is already empty there) | none possible |

60 mutations ran: 48 were killed by the builder's tests, 10 survived and are now killed by the added tests R1, R2, R3, R5, R6, R7, R8 and R12 (M12, M19b, M25, M38, M39, M40, M50, M53, C2, C3), and 2 are equivalent mutants (M19, C6). Zero survivors remain.

## Findings

- L1 (fixed): the original tests did not pin the unknown check type result, an empty artefact for text-absent, the exact three-byte and four-byte boundary of the 1 MB limit, a leading-space field line, an empty message, a closing marker inside a value, the frozen type list or the exact prefix of the check-list refusal. Added R1 to R12 (12 tests; 62 became 74 passing).
- L2 (accepted): the AC11 timing is a best of five (20 ms) and passes with a wide margin, but a cold first call over a 1 MB text with ten entries took about 74 ms and a 1 MB artefact of 524288 one-character lines with two entries took about 129 ms in the reviewer's probe, because every entry scans the lines again through a closure. Ordinary artefacts are far below this. Not worth a change now; gac-s18c should not call the module once per entry.
- L3 (accepted, passed to gac-s18a and gac-s18c): the module trusts the entry shape. An entry with a `text` that is not a string is not refused: `text-present` with `undefined` compares against the word `undefined`, `text-present` with `5` matches the character 5, `heading-present` with `undefined` throws a `TypeError`, and an empty `text` makes `text-present` always pass and `text-absent` always fail. An entry with an invalid or missing `name` makes `buildOrgCheckId` throw a `TypeError` for the whole call, so one bad entry hides every result of the stage. This is right if gac-s18a filters first (the builder's choice, and consistent with AC9), but a caller that passes unfiltered entries can reach it. Recommend that gac-s18a refuses an empty or non-string `text` and an invalid `name`, and that gac-s18c catches the `TypeError` and reports a fixed message rather than judging the stage.
- L4 (accepted): an unknown check type returns `not-run` with `Not judged: unknown check type.`, as the story is silent. That is the safest word (never a pass), but gac-s18c must decide what a `not-run` result means for a block-mode entry (the spike should say whether it refuses); at present a block entry with a mistyped type would not refuse.
- L5 (accepted): `field-filled` is strict about the form: the line must start with `**` at column 0 (a bulleted or indented line fails, T30, R2), the colon must sit inside the bold marker (`**Owner**: Dana` fails), and a value that is bold placeholder text such as `**N/A**` counts as filled. Closing hashes in a heading (`# Sec #`) are not stripped, and a line holding a Unicode line separator does not match a heading. All follow the story wording; mention them in the organisation-facing help of gac-s18d.

Also noted, no action: `checkList` does not refuse `Org-check:x` or an id with a leading space (no id pattern in the check list rejects them either), but the story reserves exactly the lower-case prefix, and a platform identifier built by the module can never equal them.

## What could not be run

The full suite (`npm test`, `scripts/run-all-tests.js`) was not run, by the rules of the task (it makes git commits and runs git pull). Only the new file, `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` were run. The verification script (manual) was read, not run, because it needs gac-s18a and gac-s18c.

## Controls

The new file 74 of 74. `tests/check-gac-s1-check-list.js` 56 of 56. `node scripts/check-gate-list.js` exits 0 (124 entries match the sources). The working tree held only the reviewer's own change after each mutation.
