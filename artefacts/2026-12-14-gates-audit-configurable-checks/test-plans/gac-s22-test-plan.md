## Test Plan: The pipeline state integrity script rejects a bad gateChecks record

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 2 (`review/gac-s22-review-1.md` and `review/gac-s22-review-2.md`; 0 HIGH; the four MEDIUM findings of run 1 were applied to the story). Both reviews were written by the same AI session as the story and are not independent.

Tests are specifications written before the code; each is expected to fail until the story is built, except where marked as a regression guard (passes today) or a control. Abbreviations used here: AC (acceptance criterion), CRLF (the Windows carriage return and line feed line ending), LF (the line feed line ending), DoR (definition of ready), JSON (JavaScript Object Notation).

**Proposed test file (one new):** `tests/check-gac-s22-state-integrity-gatechecks.js`. Plain Node, built-in `assert`, a local `test(name, fn)` collector. It never edits the real state file.

**How the tests run the script (the technique every test relies on).** A helper `runIntegrity(featureList)` creates a temporary operating system folder, copies the live `scripts/check-pipeline-state-integrity.js` into `<tmp>/scripts/`, writes `<tmp>/.github/pipeline-state.json` from JSON text, runs the copy with `spawnSync(process.execPath, [copy], { cwd: tmp, encoding: 'utf8', timeout: 60000 })` and returns `{ status, stdout, stderr }`. The timeout is a hang guard only; no test asserts a duration. The state is written as JSON text (never an object literal) so a test row whose gate name is `__proto__` really creates an own property when the script parses it; test T14 re-parses the written file and asserts the own key exists before it runs the script. A helper `goodGate()` returns a well formed gate entry (time `2026-12-22T04:24:29.238Z`, rule version `ba3cd16d0557`, actor `Hamish`, checks of the three result words). A helper `rowsRun(rows)` puts every row in one state file as its own feature (feature slug `row-<n>`), each feature holding two stories carrying the same bad record, one flat (`features[].stories[]`, id `flat-<n>`) and one epic-nested (`features[].epics[].stories[]`, slug `nested-<n>`), plus a well formed flat sibling `ok-<n>`; it runs the script once and returns the parsed `FAIL [C30]` lines by feature slug. Each row is its own named test that asserts on its slice of that shared run: exit status 1, a `C30` line naming the flat story, a `C30` line naming the nested story, and none naming the sibling. Seven child process runs cover the whole file (T1 to T7 group, rows of AC2, AC3, AC4, messages, severity, schema parity), so the file runs alone in a few seconds.

**Existing tests that must be run alone, unchanged (never through the full suite in a worktree because tests there run git commands):** `tests/check-gac-s17a-record-checks.js`, `tests/check-bfl-s2-real-ci-failures.js`, `tests/check-shr1-schema-harness.js`, `tests/check-b3-boolean-coercion.js`, `tests/check-wfe-s1-complete-feature-entries.js`, `tests/check-gasb-s1-gate-advance-stage.js`, `tests/check-pcr-s1-test-runner.js`, `tests/check-tst-s1-baseline-triage.js`, and `node scripts/check-pipeline-state-integrity.js` itself on the real state (self-tests and integration check). A failure in a file this story did not touch is first compared with a run on current master (known flakes are recorded in the repository's notes) before it is blamed on this change.

**Rules that shape every test here:** (1) No test compares any file with `origin/master` or runs `git diff` against it. (2) Any wall-clock value is a hang guard of 60 seconds or more. (3) Text read from source files is normalised from CRLF to LF before it is matched. (4) The real state file and the schema are read live, never frozen and never written. (5) Each table row is a separate test so a failure names its row. (6) Planted marker text uses neutral words (for example `MARKER-RESULT-7`).

**Proposed fixture files:** none committed. Everything is built at run time in a temporary folder that the test removes in a `finally` (only the folder it created).

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | No `gateChecks`, well formed records and boundary values: exit 0 and no `C30`; the repository's own state exits 0 | - | 7 (T1 to T7) | - | - | Regression guard: passes today (T3 to T6 pass today because nothing checks the field) | green |
| AC2 | Wrong record or entry shape: 4 non-object rows, 9 entries, 5 gate name rows, 3 non-object entry rows, 4 missing key rows, 1 extra key | - | 18 (T8 to T25) | - | - | - | green |
| AC3 | Single wrong fields: 5 `result`, 8 `ranAt`, 4 `ruleVersion`, 3 `actor`, 6 `ruleFile` rows | - | 26 (T26 to T51) | - | - | - | green |
| AC4 | Wrong `checks`: 3 non-list, 51 items, 2 non-object items, 1 extra key, 2 missing keys, 3 `name` rows | - | 12 (T52 to T63) | - | - | - | green |
| AC5 | Every refused row on a flat and an epic-nested story, sibling not named | - | 1 (T64) plus every row of T8 to T63 asserts both shapes | - | - | - | green |
| AC6 | Fixed message shape, no planted value in the output, gate name cut to 40 printable characters, line count bounds | - | 5 (T65 to T69) | - | - | - | green |
| AC7 | A bad record alone is a failure (exit 1, error stream); with another violation both reported; without the record only the other | - | 3 (T70 to T72) | - | - | - | green |
| AC8 | Schema parity read live in both shapes; header lists C30; inline self-tests include C30 and pass | - | 5 (T73 to T77) | - | - | - | green |
| AC9 | Real state, schema and read files unchanged; nothing written; the 8 other files pass alone; no `origin/master` comparison | - | 1 (T78) | - | 1 (verification script scenario 6) | The 8 other files are run alone by the builder, not by this file | yellow |
| NFR | Security: T65 to T69. Performance: no assertion (bounded walk). Audit: T65. Accessibility: not applicable | - | - | - | - | - | green |

Test counts by kind: 0 unit and 78 integration (every test reads files or runs a child process), 0 end-to-end: 78 numbered tests. T1 to T78 are listed below. Expected first run (red set, before the rule exists): every refusal row fails (T8 to T63 and the C30 assertions of T64 to T66, T70 to T72, T74, T76, T77); the guards that pass today are T1 to T7, T73, T75 and T78. The builder confirms that red set before coding.

---

## Tests

**Group A, valid records and backward compatibility (AC1)**
- T1 no story has `gateChecks` (flat and nested stories in one state): exit 0, no `C30`.
- T2 a story with a state of other fields only (a story with `dodStatus`, `prStatus`): exit 0.
- T3 a well formed record on a flat story and an epic-nested story, all three result words, with and without `ruleFile`: exit 0.
- T4 `gateChecks: {}` and a gate entry with `checks: []`: exit 0.
- T5 boundary values all at once: 8 gate entries; a 64 character gate name; a 64 character `ruleVersion`; a 100 character actor; 50 checks; a 100 character check name; a 128 character hash; `ranAt` forms with fraction, without fraction, `Z` and `+10:00`: exit 0.
- T6 the real checked-in state: the live script run in the worktree on the live real state exits 0 (read only; run through `spawnSync` with the 60 second guard).
- T7 the four recorded `gateChecks` records read from the live real state (found by walking both story shapes) each pass when copied alone into a temporary state: exit 0 (guards against the rule disagreeing with real data; skipped with a printed note only if the live state holds none).

**Group B, record and entry shape (AC2; one row per test)**
- T8 `gateChecks` null. T9 `gateChecks` text. T10 `gateChecks` a list. T11 `gateChecks` a number.
- T12 nine gate entries (the record-level reason; exactly one `C30` line for the story).
- T13 gate name `constructor`. T14 gate name `__proto__` written through JSON text (the test re-parses the temporary file and asserts the own key before running). T15 gate name `prototype`. T16 gate name empty. T17 gate name of 65 characters.
- T18 an entry `null`. T19 an entry text. T20 an entry a list.
- T21 an entry lacking `ranAt`. T22 lacking `ruleVersion`. T23 lacking `actor`. T24 lacking `checks`.
- T25 an entry with one extra key.

**Group C, single wrong fields (AC3)**
- `result`: T26 `passed`. T27 `Pass`. T28 empty. T29 a number. T30 `null`.
- `ranAt`: T31 `yesterday`. T32 `2026-12-22`. T33 a number. T34 `null`. T35 `2026-12-22 04:24:29`. T36 `2026-13-01T00:00:00Z`. T37 `2026-02-30T00:00:00Z`. T38 `2026-12-22T24:00:00Z`.
- `ruleVersion`: T39 a number. T40 empty. T41 65 characters. T42 `null`.
- `actor`: T43 a number. T44 `null`. T45 101 characters.
- `ruleFile`: T46 text. T47 lacking `hash`. T48 an extra key. T49 `source` other than `working-copy`. T50 a numeric `hash`. T51 a 129 character `hash`.

**Group D, checks (AC4)**
- T52 `checks` text. T53 `checks` an object. T54 `checks` `null`. T55 51 items. T56 an item `null`. T57 an item text. T58 an item with an extra key. T59 an item lacking `name`. T60 an item lacking `result`. T61 `name` a number. T62 `name` empty. T63 `name` of 101 characters.

**Group E, both shapes (AC5)**
- T64 a feature with a flat story and an epic-nested story where only the nested one is bad: exactly one `C30` line, naming the nested story's slug; and the same with only the flat one bad. (Every row of T8 to T63 also asserts both shapes and an unnamed sibling.)

**Group F, messages (AC6)**
- T65 every `FAIL [C30]` line of the whole run matches `^  FAIL \[C30\]: <slug> / <id>: gateChecks <sentence>\.$` where the sentence is one of the fixed list read live from the script's own constant (the test extracts the list by name from the script text, CRLF normalised, and asserts it is non-empty and has at most 12 sentences).
- T66 marker text planted in `result`, `ranAt`, `ruleVersion`, `actor`, a check `name` and `hash` (one marker each, six states) never appears in stdout or stderr.
- T67 a 100 character gate name on a bad entry is shown cut to 40 characters, and one holding a tab, a newline and a non-ASCII letter shows each as `?`.
- T68 a record with 8 bad entries gives exactly 8 `C30` lines; a record with 9 entries gives exactly 1 (AC6 bound).
- T69 the line never contains a path separator or a quotation of the entry's JSON (the output of a record with an entry holding the text of a file path in `actor` contains no part of it).

**Group G, severity (AC7)**
- T70 only a bad `gateChecks` in the state: exit 1, the line on stderr (not stdout), the failure count line `1 failure(s)` on stderr, no `WARN [C30]` anywhere.
- T71 the same story also has `prStatus: 'not-started'`: both `C13` and `C30` reported, exit 1.
- T72 the same state with `gateChecks` removed: only `C13` is reported.

**Group H, schema parity and script text (AC8)**
- T73 (control) the live schema defines `gateChecks` identically in both story shapes (deep equal), and the subschema holds the keys, required list, result enum, `source` enum and `actor` `maxLength` the rule is checked against (guards the parity test itself).
- T74 a record built from the live schema's property lists, using each result enum value and a maximal actor, is accepted (exit 0); a key the schema does not list, a result outside the enum, an `actor` one character over `maxLength` and a missing key from the required list are each refused with `C30` (in both shapes).
- T75 (regression guard) the schema file is parsed as JSON after CRLF normalisation (so the live schema is readable on Windows).
- T76 the header comment of the script mentions `C30` and the words `C15-C30 are FAIL` (CRLF normalised).
- T77 the script's own inline self-tests (run in the temporary copy; the lines before the integration check) include at least 12 lines mentioning `C30`, none starting with the failure mark, and end with `self-tests passed`.

**Group I, hygiene (AC9)**
- T78 the SHA-256 of the real `.github/pipeline-state.json`, `.github/pipeline-state.schema.json` and `scripts/check-pipeline-state-integrity.js` is taken at the start and compared at the end of the file (equal); the file's own source contains no call to `git` and no use of `origin/master` outside this sentence's own test name; nothing is created under the repository (a listing of `tests/` and `scripts/` taken at the start equals the listing at the end).

---

## Test data strategy

All data is built at run time from `goodGate()` and one bad field per row; the temporary folder is the only thing written. Planted markers are neutral text.

## Gaps and risks

- The 8 existing files are run alone by the builder (verification script scenario 6); a failure is compared with master first.
- The hash bound (128) has no real record to measure (no `ruleFile` has been recorded yet); T7 notes this and owner question Q2 covers it.
- Rows are many but each is a one line change to `goodGate()`; a mistake in `goodGate()` would fail T3 first, which is why it is the first guard.
