# Implementation review: gac-s18e advisory lines for an organisation's added checks on the command line and in continuous integration

**Branch:** feature/gac-s18e (builder commits faae1ad75 test and b0e6564d1 feat; reviewer additions in the commits that carry this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Two LOW findings accepted, one LOW finding fixed by added tests (nine survivors killed).

## Spec and quality

- Scope matches the DoR contract. The diff touches only `src/enforcement/added-check-advice.js` (new), additive edits to `src/enforcement/working-copy-rules.js` (two new functions, existing ones untouched), `src/enforcement/governance-package.js` (a `withAdded` helper and its use in the three branches that judge a valid file), `bin/skills` (a `writeAdvice` function and one call after each platform write), the new test file and the plan. `git diff origin/master...HEAD` shows no change to `cli-outer-loop.js`, `cli-gate-advance.js` or `governance/check-list.json`; `tests/check-gac-s1-check-list.js` (56 of 56) and `scripts/check-gate-list.js` (124 entries match) pass.
- (a) Never changes the exit: `writeAdvice` runs after the platform output is written and before `process.exit(result.exitCode)`; its own try/catch prints the fixed fault line. It writes to stderr only. Inside the module `adviceLines` and `adviceForCommand` each catch every fault. In the CI report the lines are appended to the report's stderr string and the report's exit is untouched. Killed mutations M01 to M04, M27, M28, M35.
- (b) Escaping: control characters, DEL, the C1 range and U+2028/U+2029 become `\uXXXX`; a leading byte order mark is stripped from the artefact before judging. Cut: the variable text is cut so the whole line is at most 300 characters and the tail (the block marker) is kept; the local-run suffix is part of the kept tail. Fixed words are only prefix, id, label, tail and suffix, so the line can exceed 300 only if the name is longer than about 200 characters, which the rule reader's name limit prevents.
- (c) The judge is called once per stage with all entries (`evaluateAddedChecks(text, stage, entries)`), after the platform validator has returned, and only the entries for the stage being run are shown (the module filters by stage before building lines). The artefact is read once.
- (d) The mapping is a frozen table, `dor-signed-off` is an alias, a gate not listed (including names such as `constructor`) has no stage. T2 compares against the live `STAGE_GATES` exported by `src/web-ui/modules/gate-check-results.js` (it requires the real module, not a copy) and asserts it has five stages, so a sixth stage added on the web fails the test.
- (e) CI: the three branches read. Base valid: entries come from the base bytes (T34 shows base, not head). Base invalid and head valid: the head entries. Local run: the checked-out file when it is valid. Base invalid and head invalid, base absent, no definition of ready file found, a malformed local file: these paths return the report's existing lines with no added lines (T37, T40). So an invalid or malformed organisation file never produces lines that could read as the platform's own verdict; every added line carries the `ADVISORY (organisation rules): org-check:` prefix. Only the `definition-of-ready` stage can appear (M31 shows a wrong stage is caught).
- (f) Version 1 file, no file, no product, unreadable or malformed file: `judgeAddedCheckBytes` returns an empty list and the command prints no line (T20 to T30). The builder's T7 and T20 to T24 compare stdout and exit code exactly and stderr after removing only the three lines gac-s10c1b writes by design when the file is present ("Organisation rules judged", "No rule file in this working copy", "Advisory: the command line"). T16 strips the platform's clock fields (keys ending `At`, `updatedAt`, `lastUpdated`) before comparing the state bytes; that is the only normalisation and it is broader than necessary only for time fields (L2).
- (g) A failing `block` check prints `(blocks on the web only)` (T4, T13, T32); a `warn` check does not (T13). The judge's not-run results print `not judged: <reason>` with the judge's own `Not judged: ` prefix removed (T41, T44); never `fail`.
- (h) The artefact is resolved as `validate` does (relative to the root, refused outside) and read once as UTF-8 (T52, T43). A sibling directory whose name starts with the root name was not covered; added R5.
- Every acceptance criterion has a real assertion: AC1 T3 to T12; AC2 T13 to T19 (state bytes, gate-advance not refused); AC3 T20 to T31; AC4 T32 to T40; AC5 T41 to T46; AC6 T47 to T51; AC7 T52 to T56.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Time | Result |
|---|---|---|
| `tests/check-gac-s18e-advisory-lines.js` | 7 (the file's own timer 7.4 to 7.8) | 50 of 50 before, 59 of 59 after additions |
| `tests/check-gac-s10c1b-cli-thresholds.js` | 16 | 76 of 76 |
| `tests/check-gac-s10c3a-base-rules-reader.js` | 18 | 45 of 45 |
| `tests/check-gac-s10c3b-ci-report.js` | 6 | 78 of 78 |
| `tests/check-gav-s1-gate-advance-validation.js` | under 1 | 57 of 57 |
| `tests/check-cli-outer-loop.js` | 1 | 33 of 33 |
| `tests/check-gasb-s1-gate-advance-stage.js` | 1 | 88 of 88 |
| `tests/check-cdg7-gate-advance.js` | 1 | exit 0 |
| `tests/check-gpa-sc03-cli-validate-ci.js` | 1 | 13 of 13 |
| `tests/check-cli-governance.js` | under 1 | 5 of 5 |

## Mutations (file restored with `git checkout -- <file>` after each; `git status --short` empty after each; run of `tests/check-gac-s18e-advisory-lines.js`)

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M01 | advice exits with code 3 | killed | T7 (6 failures) |
| M02 | advice written to stdout | killed | T3 (15) |
| M03 | advice printed before the platform output | killed | T3, T11 (9) |
| M04 | exception in advice propagates from bin/skills | survived the builder's tests; killed by added R1 | R1 |
| M05 | escaping removed | killed | T47 |
| M06 | escape only newline | killed | T47 |
| M07 | C1 range not escaped | survived; killed by added R2 | R2 |
| M08 | line separators not escaped | killed | T47 |
| M09 | maximum 301 | killed | T48 |
| M10 | maximum 299 | killed | T48 |
| M11 | whole line cut (marker lost) | killed | T48 |
| M12 | no cut | killed | T48 |
| M13 | judge once per entry | killed | T52 |
| M14 | entries of every stage kept | survived; killed by added R3 | R3 |
| M15 | mapping lacks test-plan-complete | killed | T1, T2, T12 |
| M16 | dor-signed-off not aliased | killed | T1, T9 |
| M17 | discovery mapped to definition | killed | T1, T2, T12 |
| M18 | stage lookup without own-property check | survived; killed by added R4 | R4 |
| M19 | byte order mark not stripped | killed | T46 |
| M20 | `Not judged: ` prefix kept | killed | T41, T44 |
| M21 | not-run printed as fail | killed | T41, T44 |
| M22 | block marker missing | killed | T4, T13, T32, T48 |
| M23 | block marker on every failing line | killed | T4, T6, T13 |
| M24 | artefact read twice | killed | T52 |
| M25 | path outside the repository accepted | killed | T43 |
| M26 | root prefix without separator (sibling directory) | survived; killed by added R5 | R5 |
| M27 | `adviceLines` fault rethrown | killed | T50, T54 |
| M28 | `adviceForCommand` fault rethrown | survived; killed by added R6 | R6 |
| M29 | fault line loses the local suffix | survived; killed by added R7 | R7 |
| M30 | default prefix changed | killed | T3 and 19 more |
| M31 | CI shows the wrong stage | killed | T32, T34, T35, T36, T38, T39 |
| M32 | CI local-run suffix dropped | killed | T38, T39 |
| M33 | CI base branch judges the head file | killed | T32, T34 |
| M34 | CI head-repair branch gives no entries | killed | T36 |
| M35 | CI fault rethrown | survived; killed by added R8 | R8 |
| M36 | CI replaces its own lines | killed | T32, T55 |
| M37 | CI local run judges nothing | killed | T38, T39 |
| M38 | CI unreadable artefact not reported (empty text judged) | survived; killed by added R9 | R9 |
| M39 | reader does not return an empty list for a malformed or version 1 state | equivalent mutant (the interpreter gives no added check list in those states, so the result is the same) | none possible |
| M40 | reader does not check the read state before judging | equivalent mutant (judging undefined bytes throws and is caught, giving an empty list) | none possible |

40 mutations ran: 29 killed by the builder's tests, 9 survived and are now killed by R1 to R9, 2 are equivalent mutants.

## Findings

- L1 (fixed): nine survivors, mostly the outer fault handlers and boundary cases (bin-level fault, C1 and DEL escapes, other-stage entry with an unreadable artefact, inherited property names as gate names, sibling directory path, fault line prefix and suffix, CI fault in reading the entries, CI unreadable artefact). Added R1 to R9 to the new test file (9 tests; 50 became 59 passing).
- L2 (accepted): T16's clock normalisation drops every key ending in `At` plus `updatedAt` and `lastUpdated`, which is wider than the one timestamp the platform writes; a state difference in a field with such a name would not be seen. The bytes are otherwise compared and the test also asserts the advance really wrote.
- L3 (accepted): the cut is by UTF-16 code unit, so a cut can split a surrogate pair in a message with characters outside the basic plane, leaving a lone surrogate at the end of the line. It does not break the 300 limit or the markers. No test covers it.
- Note: a fail line for an entry with no message and no judge detail ends with `fail: ` (a trailing space); the judge always supplies detail, so this is not reachable through the reader.

## Controls and what could not be run

All ten test files above exit 0. The working tree was clean after every mutation. Not run: a real pull request workflow (the CI report was exercised through `reportOrganisationRules` with a base reader double and through `validate --story --ci` locally, not in GitHub Actions), and verification script scenario 7 (it needs the real pull request run).
