# Implementation review: gac-s17a record each check's result in the pipeline state when the command line passes a gate

**Branch:** feature/gac-s17a (builder commits 031151831 red tests, a123a9fdd implementation, 62c10d619 three neighbouring test edits, 7e883f85c two stale gac-s18e test fixes; reviewer additions in the commit that carries this record and the commit before it). **Reviewer:** an independent agent session, not the builder. **Verdict:** PASS WITH FINDINGS. No HIGH finding. One MEDIUM finding (the repository's own integrity script does not check the new field at all), four LOW findings. Five tests were added to kill survivors.

## Spec and quality

- Scope matches the DoR contract: the schema (first, in both the flat story shape and the epic nested story shape, identical definitions), `src/enforcement/cli-advance.js` (new exported `recordGateChecks`, after the end of `advance()`), `src/enforcement/cli-gate-advance.js` (import line 9, one added line after the `advance(...)` call at line 228, helpers after the end of `gateAdvance()`), `src/enforcement/working-copy-rules.js` (a `ruleFile` property on the two non-refusal returns of `thresholdRules`), the Limits sentence in `src/web-ui/routes/gates.js`, one note in `governance/check-list.json`, the quoted sentence in `tests/check-gac-s2-gates-view.js`, the new test file and the plan. Nothing else under `src/web-ui` reads or writes `gateChecks` (grep of the diff: only the Limits sentence).
- Recording only on a pass (headline risk a). Every refusal (missing argument, order check, field allow-list, malformed or unreadable rule file, validation failure) returns before the `advance(...)` line, so nothing is written (tests T11 to T15 compare the state bytes). The record is attempted only when `advance` returned exit code 0. A failure of the second step cannot leave a partial record: the write is a temporary file then a rename, and the temporary file is removed on failure (T22, mutations 30 and 31). The one honest limit: the advance and the record are two separate writes, so a crash between them leaves the stage advanced with no record (see L1). The fixed line on stderr says so when the write or read fails and the exit code and standard output stay those of the advance (T22 to T24).
- Bounded size (b). The record is one object per gate name on the story's own entry; a second run replaces the first (T19; mutations 28 and 29 grow the record and are killed). At most eight keys per story (the gate names; `definition-of-ready` and `dor-signed-off` are both accepted names and could each hold an entry). The entry holds the check names and results only (mutations 5 and 6 killed).
- Schema and integrity script. The test's strict walker handles `type`, `enum`, `required`, `additionalProperties` (false and schema), `maxLength`, `format: date-time` and `items`, which is what the new subschema uses, so it is a fair substitute for a full validator for this field. The reviewer added negative cases for every one of those keywords (R5). The repository's integrity script (`scripts/check-pipeline-state-integrity.js`) does not read `gateChecks` at all: a hand-written record with `result: "passed"`, an extra key, `ranAt: "x"` and a numeric `ruleVersion` gives "0 fail", exit 0 (run by the reviewer in a temporary folder). See M1.
- Values written (c). Names and results come from the validator's own checks; the artefact text is never stored (mutations 5 and 6). `actor` is the operating system user name from `os.userInfo()`: a throw gives `unknown`, a non-text or empty value now gives `unknown` (R1), control characters are removed and the value is cut at 100 characters (T30). Time is the platform's own clock. No secret reaches the record. Unicode line and paragraph separators and bidirectional marks are not removed from the actor (L3).
- Prototype pollution (d). `recordGateChecks` refuses `__proto__`, `constructor` and `prototype` as story id or gate name before reading the file (T31, mutations 24 and 25 killed); a gate name that is not one of the known gates fails validation first.
- Line endings (e). `git diff --numstat` shows small, local edits in the three CRLF source files (no whole-file noise). The state file keeps two-space indentation, LF and a final newline, exactly as `advance` writes it (R3 compares bytes).
- Check list citations (f). `cli-outer-loop.js` is untouched. The only edits in `cli-gate-advance.js` are at line 9 (the require line, same line) and after line 221. `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` exit 0 (124 entries match); mutation 22 (inserting a line above the cited lines) is killed by T29.
- Feature level gates (g). An unknown story at a feature level gate records nothing and prints nothing; an unknown feature fails as before (T15, mutation 26). A feature level gate for a known story records on the story (as designed).
- Not-run (h). A check that did not run is stored as `not-run`, never `pass` (T10, mutation 3 killed); the schema enum is exactly `pass`, `fail`, `not-run` (T3, mutations 42 to 44).
- Web side (i). Nothing new is read by the web beyond the Limits sentence.

### The three neighbouring edits and the fourth

- `tests/check-gasb-s1-gate-advance-stage.js` T7: the story list is now compared with `gateChecks` removed from the after side; every other field of the story and the feature must still be equal. Narrow, intent kept.
- `tests/check-gac-s10c3b-ci-report.js` T66: deletes the `note` only for the entry `check:cli:gate-fields`, which this story changes by contract. Narrow, intent kept.
- `tests/check-gac-s18e-advisory-lines.js` `stripClock`: `gateChecks` is dropped from the comparison of state bytes with and without a rule file, because the record holds the rule file hash. Narrow; the rest of the file is still compared. H3 now expects `ruleFile` among the returned keys: narrow, intent kept.
- `tests/check-gac-s18e-advisory-lines.js` H2 (commit 7e883f85c, not listed in the contract): the old check compared three files with origin/master and so failed for any later branch. It is replaced by a text check that the validator and gate-advance do not load the advice modules and that `bin/skills` does. This is weaker in one way (it no longer detects unrelated edits to those files) and still tests the wiring intent; accepted, see L2.

## Timings (seconds, wall time alone, with Node start-up, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s17a-record-checks.js` (43 tests after additions) | pass | 3.5 |
| `tests/check-gac-s10c1b-cli-thresholds.js` | pass | 13.6 |
| `tests/check-gac-s10c3a-base-rules-reader.js` | pass | 23.1 |
| `tests/check-gac-s10c3b-ci-report.js` | pass | 6.2 |
| `tests/check-gav-s1-gate-advance-validation.js` | pass | 0.4 |
| `tests/check-cli-outer-loop.js` | pass | 0.3 |
| `tests/check-gasb-s1-gate-advance-stage.js` | pass | 0.9 |
| `tests/check-cdg7-gate-advance.js` | pass | 0.5 |
| `tests/check-gac-s18e-advisory-lines.js` | pass | 8.1 |
| `tests/check-gac-s2-gates-view.js` | pass | 1.6 |
| `tests/check-gac-s5a-work-status.js` | pass | 1.2 |
| `tests/check-gac-s1-check-list.js` | pass | 4.9 |
| `scripts/check-gate-list.js` | pass | not timed |

## Mutations (source restored with `git checkout -- <file>`; `git status --short` empty after each; run of `tests/check-gac-s17a-record-checks.js`)

51 mutations ran (the 52nd pattern did not apply: a schema rename on the epic shape, which T2 covers anyway). Runner: scratch script gac-s17a-mutate.js (not committed).

| # | Mutation | Result | Killed by |
|---|---|---|---|
| 0 | record whenever, not only after a passed advance | equivalent in practice (when `advance` fails the story is missing or the file unreadable, so the record also finds nothing) | none possible |
| 1 | record on a failed validation | killed | T11 |
| 2 | record before the advance | killed | T22, T23, T24 |
| 3 | `not-run` recorded as `pass` | killed | T6b, T10, T16 |
| 4 | `passed` recorded instead of `pass` | killed | T6, T6b, T16, T30 |
| 5 | extra field added to each check | killed | T6, T6b, T16, T30 |
| 6 | validator output (artefact derived text) added to the entry | killed | T7, T30 |
| 7 | actor not bounded | killed | T30 |
| 8 | control characters not stripped | killed | T30 |
| 9 | empty actor kept | survived the builder's tests; killed by R1 | R1 |
| 10 | non-text actor accepted | survived; killed by R1 | R1 |
| 11 | user name lookup throw escapes | killed | T30b |
| 12 | rule version missing | killed | T7, T17, T18, T30 |
| 13 | rule version keeps CRLF (not normalised) | killed | T17, T18 |
| 14 | rule version cut at 8 characters | killed | T7, T17, T18 |
| 15 | time missing | killed | T7, T19, T30 |
| 16 | `ruleFile` never recorded | killed | T7, T8, T8b |
| 17 | check results not recorded (names only) | killed | T6, T6b, T10, T16, T30 |
| 18 | stage default broken | killed | T6 and 14 others |
| 19 | failure line replaces the advance's stderr | survived; killed by R2 | R2 |
| 20 | record failure changes the exit code | killed | T22, T23 |
| 21 | read failure not reported | killed | T22, T23 |
| 22 | line cited by the check list moved | killed | T29 |
| 23 | guard for a validator result without checks removed | equivalent (validate always returns a checks array; a throw is caught and reported) | none possible |
| 24 | story id `__proto__` and similar accepted | killed | T31 |
| 25 | gate name `__proto__` accepted | killed | T31 |
| 26 | unknown story treated as an error | killed | T15 |
| 27 | key grows as gate plus time | killed | T6 and 12 others |
| 28 | record becomes an array that grows | killed | T6 and 11 others |
| 29 | gateChecks reset on every record | killed | T20 |
| 30 | rename skipped (temporary file never replaces the state file) | killed | T22, T23 |
| 31 | temporary file left on failure | killed | T22 |
| 32 | feature `updatedAt` touched | killed | T21 |
| 33 | story `updatedAt` touched | survived; killed by R3 | R3 |
| 34 | no final newline | survived; killed by R3 | R3 |
| 35 | four-space indent | survived; killed by R3 | R3 |
| 36 | first feature used whatever the slug | survived; killed by R4 | R4 |
| 37 | read failure treated as success | killed | T23 |
| 38 | `ruleFile` hash for no file wrong | killed | T8 |
| 39 | `ruleFile` hash for a file replaced by `none` | killed | T8b |
| 40 | `ruleFile` dropped (no file case) | killed | T7, T8 |
| 41 | `ruleFile` dropped (file case) | killed | T8b |
| 42 | schema enum gains `passed` (both shapes) | killed | T3 |
| 43 | schema enum free-form (flat shape only) | killed | T3 |
| 44 | schema enum free-form (epic shape only) | killed | T3 |
| 45 | schema `required` removed | survived; killed by R5 | R5 |
| 46 | schema `required` loses `ruleVersion` | survived; killed by R5 | R5 |
| 47 | schema `maxLength` removed | survived; killed by R5 | R5 |
| 48 | schema `date-time` removed | survived; killed by R5 | R5 |
| 49 | schema allows extra keys on a check | killed | T4 |
| 50 | schema `ruleFile.source` free text | survived; killed by R5 | R5 |

Survivors after the additions: mutations 0 and 23, both equivalent. Re-run of the 14 earlier survivors after R1 to R5 were committed: 12 killed, 2 equivalent.

## Added tests (committed to the new test file)

R1 empty, numeric, null, undefined and object user names are stored as `unknown`. R2 a failed second write keeps the advance's own stderr text first. R3 `recordGateChecks` changes only `gateChecks` on the named story and writes the exact bytes (LF, two spaces, final newline). R4 `recordGateChecks` writes into the named feature, and an unknown feature records nothing. R5 the strict walker rejects each missing required key, a 101 character actor, a bad time, another rule file source, a missing hash, a missing check name, in both the flat and the epic shape, and the two shapes are identical. The file went from 38 to 43 passing, 3.5 s alone.

## Findings

- M1 (MEDIUM, open, for the owner): `scripts/check-pipeline-state-integrity.js` does not check `gateChecks`, and the repository's own schema validator ignores enum and `additionalProperties` (the builder's note), so a hand-written bad record (result `passed`, extra key, bad time, numeric version) passes silently, as the reviewer confirmed by running it. Only the new test's strict walker enforces the schema. Recommended: a later story adds an integrity rule (for example C30: each `gateChecks` entry has the four required keys and results from the three values) before gac-s5a starts reading the field. Not a defect of this story's contract.
- L1 (LOW, accepted): the advance and the record are two writes; a crash between them leaves the stage advanced and no record. The fixed line reports an ordinary failure; a hard crash is silent. AC7 accepts this.
- L2 (LOW, accepted): the gac-s18e H2 rewrite (commit 7e883f85c) was outside the contract's list of edits and trades a git comparison for a text check. Reasonable, since the old check could not survive any later edit of those files; the owner should know it was changed.
- L3 (LOW, accepted): the actor is cleaned of ASCII control characters only; Unicode line separators (U+2028, U+2029) and bidirectional marks pass. They are harmless in JSON but could confuse a display; the web side escapes on output (gac-s5a to confirm).
- L4 (LOW, accepted): the entry key is the gate name as typed, so `definition-of-ready` and `dor-signed-off` can each hold a record for one story (at most eight keys). Bounded.

## Controls and what could not be run

No real repository run of `bin/skills gate-advance` against the live `.github/pipeline-state.json` (the reviewer never edits it; all runs used temporary folders). No CI run. The full test suite was not run (rules forbid it). Working tree clean after every mutation.
