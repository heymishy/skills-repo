## Test Plan: Read version 2 of an organisation's rule file: added checks and declared continuous integration checks

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-22
**Review status:** PASS, run 1 (`review/gac-s18a-review-1.md`; 0 HIGH; 1-M1 applied to the story; 1-M2 is the list of amended tests below).

Tests are specifications written before the code; each is expected to fail until the story is built except those marked as a control or regression guard. Abbreviations: AC (Acceptance Criterion), CI (continuous integration), BOM (byte order mark), JSON (JavaScript Object Notation). Runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file as plain Node. The new file must stay under about 30 seconds alone (expected under 3 seconds).

**Proposed test file:** `tests/check-gac-s18a-read-v2.js` (new, plain Node, built-in `assert`, same shape as `tests/check-gac-s10a1-tenant-rules-function.js`: a local `test(name, fn)` collector, `interpretTenantRules(text, floors, modes)` called with the floors and modes of `tests/fixtures` as that file does, and `v2 = (extra) => JSON.stringify(Object.assign({ schemaVersion: 2 }, extra))`). No fixture file is stored; every file text is built in memory.

## Existing tests amended (named cost, review 1-M2)

| File | Change |
|---|---|
| `tests/check-gac-s10a1-tenant-rules-function.js` | T29, T30, T31b, T31c: the expected reason becomes `schemaVersion is missing or not 1 or 2`. T31 (`{"schemaVersion":2}`) moves to the new file as a valid file (this file keeps a case for `{"schemaVersion":3}` as malformed). Any whole-result assertion gains `addedChecks: []` and `ciChecks: []`. |
| `tests/check-gac-s10b1c1-confirm-refusal.js` | the reason text expected for a bad `schemaVersion` |
| `tests/check-gac-s10c1b-cli-thresholds.js` | the reason text expected for a bad `schemaVersion` |

Every other assertion of those three files must pass unchanged (the regression guard for AC1).

## AC Coverage

| AC | Description | Tests | Type |
|----|-------------|-------|------|
| AC1 | version 1, absent and malformed results unchanged plus two empty arrays | T1 to T6 | unit, regression |
| AC2 | schemaVersion 2 read; other values malformed with the new reason | T7 to T13 | unit |
| AC3 | version 1 file with the new keys: not recognised, no effect | T14, T15 | unit |
| AC4 | valid added checks returned as fresh plain objects, defaults | T16 to T21 | unit |
| AC5 | each kind of invalid added check rejected alone | T22 to T36 | unit |
| AC6 | valid and invalid declared CI checks | T37 to T50 | unit |
| AC7 | counts over the limits | T51 to T54 | unit |
| AC8 | key not an array | T55, T56 | unit |
| AC9 | order of rejections, floor never weakened | T57 to T60 | unit |
| AC10 | hostile values, nothing run | T61 to T68 | unit, security |
| AC11 | time | T69 | performance |

## Tests

**AC1.** T1 (control): a version 1 file with thresholds, modes and a note returns the same `settings`, `rejections`, `notRecognised`, `notices`, `state`, `hash`, `schemaVersion` 1 and `note` as the expectations frozen in gac-s10a1's own tests, plus `addedChecks` `[]` and `ciChecks` `[]`. T2: the absent file (`null`) returns the two arrays empty and `schemaVersion` null. T3: a malformed file (not JSON) returns `settings` null and the two arrays empty. T4: a malformed file for a bad version returns the two arrays empty. T5: the hash of a version 1 file is identical to `hashRuleText` of the same text. T6: `Object.keys` of the result in each of the three states lists exactly the old keys plus `addedChecks` and `ciChecks`.

**AC2.** T7: `{"schemaVersion":2}` returns state `file`, `schemaVersion` 2, empty arrays. T8: `2.0` is accepted as 2. T9 to T13: `0`, `3`, `"2"`, `true`, `null`, `2.5` and no key each return state `malformed` with the notice text `schemaVersion is missing or not 1 or 2`, `settings` null.

**AC3.** T14: `{"schemaVersion":1,"addedChecks":[{"name":"a-b"}]}` lists `addedChecks` in `notRecognised`, returns `addedChecks` `[]`. T15: the same with `ciChecks`.

**AC4.** T16: one valid entry of each type returns the six fields in the stated order. T17: `mode` omitted returns `warn`; T18: `message` omitted returns `null`; T19: a `block` mode and a 200 character message are kept; T20: entries come back as new objects (mutating the result does not change a second call's result; the object has no prototype surprises: `Object.getPrototypeOf` is `Object.prototype`). T21: all five stages and all four types are accepted.

**AC5.** One test each, asserting the rejection's `setting`, `given` and `reason`, that the other entries are still returned, and that `settings` still holds the platform values: T22 an entry that is a string; T23 an entry that is an array; T24 `null` entry; T25 an unknown key inside an entry; T26 `name` a number; T27 `name` of one character; T28 `name` of 41 characters; T29 `name` with a capital; T30 `name` `gate:discovery` (colon); T31 a repeated name (the second is rejected, the first kept); T32 `stage` `build`; T33 `type` `regex`; T34 `text` empty, 121 characters and with a control character (three cases); T35 `mode` `stop`; T36 `message` of 201 characters and with a control character (two cases).

**AC6.** T37 a valid declared entry with all five fields; T38 `guards` and `description` omitted return `null`; T39 `workflowFile` not under `.github/workflows/`; T40 `workflowFile` ending `.txt`; T41 `workflowFile` holding `..`; T42 `workflowFile` holding a backslash; T43 `workflowFile` of 101 characters; T44 `.yaml` accepted; T45 `job` empty, 101 characters, control character (three cases); T46 `guards` `build`; T47 `description` of 201 characters; T48 a repeated pair is rejected and a repeated file with another job is accepted; T49 a repeated name among declared checks rejected, while the same name used in `addedChecks` and `ciChecks` is accepted (separate lists); T50 pair comparison is exact (a different case of the file name is a different pair).

**AC7.** T51: 10 added checks all returned; T52: 11 returns 10 and rejects the eleventh with reason `more than 10 entries`; T53: 20 and 21 declared likewise (`more than 20 entries`); T54: 12 entries where the third is invalid returns 9 valid, one rejected for its own fault and two for the limit.

**AC8.** T55: `"addedChecks": {}` returns rejection `addedChecks must be an array` and the rest applies (a threshold in the same file is still taken). T56: `"ciChecks": "x"` likewise.

**AC9.** T57: a file with a bad threshold, a bad mode, a bad note, a bad added check and a bad declared check returns the rejections in the stated order. T58: all entries rejected leaves `settings` equal to the platform values. T59: a valid raise and an invalid added check in one file applies the raise. T60: no `settings` value is lower than the platform's in any test file case (a sweep over T7 to T59 results).

**AC10.** T61: hostile `text` (`</script><b>`, `a.*b`, `(`, `${x}`, a 100000 character string) returns plain strings, or the file is malformed for size, and never throws. T62: an entry holding `__proto__` makes the whole file malformed (the existing forbidden key rule; the result still has the two arrays empty). T63: an entry key `constructor` likewise. T64: `Object.prototype` own property names and the global's are unchanged after all of T61 to T63 (as gac-s10a1 does at its line 721). T65: nested arrays 10000 deep in a field make a rejection with a fixed tag and no throw. T66: the source of `src/enforcement/tenant-rules.js` contains none of `eval(`, `new Function`, `new RegExp(`, `RegExp(`, `require('vm')`, `child_process`, `fs` or `http` (a text scan; the one existing `require('crypto')` is allowed). T67: the rejection `reason` strings are a fixed set (every reason across T22 to T56 appears in a literal list in the test). T68: the returned entry objects hold only the stated fields (`Object.keys`).

**AC11.** T69: a 10240 byte file of ten long added checks and twenty declared checks, interpreted 100 times, mean under 20 milliseconds (a generous bound; flake risk low).

## Hygiene and wiring

H1: the new file requires only `assert` and `src/enforcement/tenant-rules.js`. H2: `node scripts/check-gate-list.js` exits 0 (the module is not cited by the check list). H3: `tests/check-gac-s10a1-tenant-rules-function.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10c1b-cli-thresholds.js`, `tests/check-gac-s10b1a-resolve-tenant-rules.js`, `tests/check-gac-s10a2-*.js` pass after the amendments (the builder runs them; a worktree must not run `npm test`).

## Gaps

No gaps. No criterion is layout dependent (no screen), so the CSS classification rule does not apply. No injectable adapter is added (the function is pure), so the production wiring rule does not apply here (it applies to gac-s18c).
