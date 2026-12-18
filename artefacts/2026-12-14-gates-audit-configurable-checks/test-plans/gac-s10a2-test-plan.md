## Test Plan: Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s10a2.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-18
**Review status:** PASS, run 5 (`review/gac-s10a2-review-5.md`; 0 HIGH; 5-M1 and 5-M2 answered in the story)

Tests are specifications written before the code; each is expected to fail until the story is built (`src/enforcement/platform-floors.js` and `governance/platform-floors.json` do not exist, and `validate` has no fifth parameter). Test runner confirmed from `package.json`: `npm test` runs `scripts/run-all-tests.js`, which runs every `tests/check-*.js` file; one file runs alone with `node tests/check-gac-s10a2-platform-floors-and-validator-settings.js`. Plain Node with built-in `assert`, `fs`, `os`, `path`, `child_process`, a tick or cross per assertion, non-zero exit on failure (the house style of `tests/check-cli-outer-loop.js`). No Playwright spec: no screen.

**Proposed test file (one for the story):** `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`.
**Proposed data files:** `tests/fixtures/gac-s10a-old-verdicts.json` (the frozen fixture, named by the story) and its generator `tests/fixtures/gac-s10a-generate-old-verdicts.js` (the "one-off script committed beside it"; the story does not name it, this plan does).

Terms: `ROOT` is the repository root. "Platform dir" is the directory `setPlatformDir(dir)` points the loader at; the loader reads `<dir>/governance/platform-floors.json` and `<dir>/governance/check-modes.json` (assumed layout, mirroring the real install; recorded in Test gaps). Test platform dirs are made with `fs.mkdtempSync` under the operating system temp directory and removed in `finally`. Validator calls that need an artefact use temporary directories created inside a second temp directory used as `repoRoot` (the path-traversal guard needs the artefact inside `repoRoot`). Every test that changes loader state calls `resetPlatformCache()`, `setPlatformDir(null)` and `setModesPath(null)` in `finally`, because the cache is process-wide.

Story shapes used (built by the test, as text):
- `S3`: a story with 3 `**ACn:**` markers, all in Given/When/Then form, an `## Out of Scope` section with a body, and `**Rating:** 2` complexity text (passes `definition-complete` and H2 at floor 3).
- `S3x2`: a story with 3 criteria of which only 2 contain given, when and then.
- `S2`: a story with 2 criteria.
- `S4`: 4 criteria all Given/When/Then. `S4g3`: 4 criteria of which 3 are Given/When/Then (AC7's shape).
- `S5g4`: 5 criteria of which 4 are Given/When/Then.
- `DOR(story)`: a definition-of-ready artefact with `**Story reference:** <relative path>`, a test plan reference and a review artefact, so H1 passes and the validator reaches H2 (the pattern used by T8 and T9 in `tests/check-cli-outer-loop.js`). `DOR-noheader`: a DoR text with no `**Story reference:**` line and no `artefacts/<slug>/stories/` path.
- `result.checks` is the per-check list the validators already return (gac-s4): `{ id, name, result }` with `pass`, `fail` or `not-run`.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Floors file missing, empty, corrupt, array or bad value gives floors 3 and 3 and a `floors-unreadable` notice | 14 | — | — | — | — | 🟢 |
| AC2 | A corrupt floors file with shipped modes: an organisation's 4 still takes effect | 1 | 2 | — | — | — | 🟢 |
| AC3 | Missing, corrupt or partly invalid modes file: every stage `block` and a `modes-unreadable` notice | 9 | — | — | — | — | 🟢 |
| AC4 | No `settings`: a 3-criteria story passes `definition-complete` and check H2 | 1 | — | — | — | — | 🟢 |
| AC5 | Settings 4 and 4 on a 3-criteria story fail `definition-complete` with the exact message | 2 | — | — | — | — | 🟢 |
| AC6 | The same settings fail H2 for the same story under `definition-of-ready` | 1 | — | — | — | — | 🟢 |
| AC7 | A 4-criteria, 3-Given/When/Then story fails H2 with the Given/When/Then message | 1 | — | — | — | — | 🟢 |
| AC8 | `dor-signed-off` gives the same result as `definition-of-ready` | 3 | — | — | — | — | 🟢 |
| AC9 | An invalid `settings` value becomes the loader's floor (3, or 5 when the floors file says 5) | 14 | — | — | — | — | 🟢 |
| AC10 | `settings` change nothing for `branch-complete` (with and without `context`) or the other four gates | 10 | — | — | — | — | 🟢 |
| AC11 | The three default messages are character-for-character unchanged; sibling suites still pass | 3 | 2 | — | — | — | 🟢 |
| AC12 | `check-gate-list.js` and T8c and T9c pass with the updated `check-list.json` | — | 2 | — | — | — | 🟢 |
| AC13 | Frozen fixture: old verdicts equal new verdicts on every matching entry; thresholds 40 and 5 enforced | — | 3 | — | — | — | 🟢 |
| AC14 | No `acCount < 3`, `acMarkers.length < 3` or `gwtCount < 3` remains | 1 | — | — | — | — | 🟢 |
| AC15 | A tenant root with no or with a weaker `governance/` is ignored; platform files are used | 2 | — | — | — | — | 🟢 |
| AC16 | `STAGE_NAMES` equals the keys of `STAGE_GATES`; `readCheckModes` uses it | 2 | — | — | — | — | 🟢 |
| AC17 | Header-less DoR with raised settings fails H2 with the exact message; at the floor it is skipped | 5 | — | — | — | — | 🟢 |
| AC18 | `setModesPath` and `setPlatformDir` clear the cache | 3 | — | — | — | — | 🟢 |
| NFR | Performance (loader under 5 ms per call), security (corrupt files only make it stricter), audit (rule version changes) | 3 | — | — | — | — | 🟢 |

Plus shape checks not tied to one AC: T1 (shipped files), T2 (positive floors), T3 (floors and modes fail independently), T4 (read once and cached) and T30 (the two modes callers agree): 5 unit. Total: 89 tests: 77 unit (T1 to T19, T21 to T78; T20 is not used), 9 integration (IT1 to IT9), 3 NFR (T79 to T81), 0 end-to-end. Each row of a table-driven test is its own test.

### How a deliberately broken implementation is caught

| AC | Broken implementation | Test that fails |
|----|----------------------|-----------------|
| AC1 | Returns `undefined`, `NaN` or the corrupt value; keeps a valid sibling floor; no notice | Each row asserts exactly 3 and 3, the notice kind and `Number.isInteger` on both |
| AC2 | The loader throws or returns floors that make `interpretTenantRules` apply 3 | Effective criteria minimum must be 4 |
| AC3 | Only the invalid stage blocks; or the missing-file case leaves `warn`; no notice | All five stages are asserted `block` in every row, including the four valid ones |
| AC4 | Hard-codes 4, or breaks the default | The 3-criteria story must pass both gates |
| AC5 to AC7 | Ignores `settings`, or uses it for one gate only, or changes the message wording | Exact `stderr` equality, exit codes 11 and 2, and the per-check list |
| AC8 | Handles only `definition-of-ready` | The same call under `dor-signed-off` compared field by field |
| AC9 | Uses the constant 3 when the floors file says 5 | The floor-5 rows expect `minimum 5` |
| AC10 | Reads `settings` in other gates or treats `context` as settings | Equality of full results with and without `settings` for pass and fail artefacts of every gate |
| AC11 | Rewords a message | `assert.strictEqual` on the whole string |
| AC12 | Forgets to update the quoted lines in `governance/check-list.json` | `check-gate-list.js` exits non-zero; the note text check |
| AC13 | Changes any verdict of any existing artefact (for example `<= 3`) | Fixture comparison over about 570 real artefacts; threshold self-test |
| AC14 | Leaves a literal 3 | The scan |
| AC15 | Reads floors from `repoRoot` | A raised platform floor must apply while the tenant dir holds none or a lower one |
| AC16 | A third copy of the stage list | List equality |
| AC17 | Skips H2 silently for header-less files | Exact message and exit code 2 |
| AC18 | Caches the first result forever | Two different files, one process |

---

## Coverage gaps

No acceptance criterion is left without an automated test. Nothing depends on browser layout, so there is no `CSS-layout-dependent` gap and no end-to-end tooling is needed. AC12 and parts of AC11 are regression guards that pass before the story is built; they are marked, because a test that passes before implementation normally signals a wrong test. They can still fail when the implementation is wrong (see the table above). Items that cannot be tested exactly as written are under "Criteria that need a story edit".

---

## Criteria that need a story edit

The story is not changed by this plan.

1. **AC15 cannot be observed through `validate`'s result.** AC15 says `validate(path, gate, tenantDir)` is called "Then the platform's own files are used and definition of ready is `block`". `validate` returns only an exit code, text and per-check results; "definition of ready is block" is a mode, and validators take no modes. The test therefore asserts (a) through `validate`: the platform floors apply (a raised platform floor of 4 set with `setPlatformDir` is enforced although the tenant dir has none, or a lower one), and (b) through `loadPlatformFloors()` called after the `validate` call: definition of ready is still `block` although the tenant dir's `governance/check-modes.json` says `warn`. Suggested edit: reword so the mode assertion names the loader, not `validate`.
2. **AC8 says "the result is the same", but a passing result's `stdout` contains the gate name** (`validate OK: definition-of-ready` against `validate OK: dor-signed-off`). The test compares `exitCode`, `stderr` and `checks` exactly and `stdout` with the gate name replaced. Suggested edit: define "same" as exit code, error text and per-check list.
3. **`readModesFile(path, stageNames)` has no stated return shape.** The story says `readCheckModes` keeps its own shape and `loadPlatformFloors` returns `{ floors, platformModes, notices }`, but not what `readModesFile` returns, so it cannot be tested directly. It is tested through its two callers (T30: both callers give the same modes for the same file). Suggested edit: state the return shape.
4. **The shape of `governance/platform-floors.json` is described twice.** It "holds `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }`" and also "names [the modes file] as the modes source". The test (T1) asserts the two floor values and that the file parses as an object; it does not assert a key for the modes source. Suggested edit: say whether such a key exists.
5. **AC1 does not say what happens to a valid sibling floor when one floor is bad.** The text says the loader "returns the last resort numbers" (plural), so the tests assert both are 3 when either is bad (rows with a valid sibling of 5). If the owner means "only the bad floor falls back", the story must say so.
6. **AC9 and the settings paragraph disagree on the range.** The paragraph says a value that is not an integer from 3 to 20 becomes the floor; if the platform floor is 5 and `settings` carries 4 (an integer in 3 to 20), is it kept (below the floor) or raised to 5? Not tested (see Test gaps); the story should state it because it decides the no-weakening guarantee for direct callers.

No criterion is impossible. Items 1 and 2 are wording problems; items 3 to 6 are missing facts.

---

## Test Data Strategy

**Source:** Mixed: synthetic (temporary platform dirs, tenant dirs, stories and artefacts built by each test), the repository's real shipped governance files, and one frozen fixture generated from the repository's own definition-of-ready artefacts before any source edit.
**PCI/sensitivity in scope:** No
**Availability:** Available now, except the frozen fixture, which is generated as the first coding task (a dependency on the builder, below)
**Owner:** Self-contained for synthetic data; the platform owner for the fixture's regeneration

### Data requirements per AC

| AC | Data needed | Source | Sensitive fields | Notes |
|----|-------------|--------|-----------------|-------|
| AC1 | Floors files: absent, `''`, `{not json`, `[3,3]`, `null`, `5`, and objects with a bad floor | Synthetic temp dir | None | Valid modes file alongside, from the shipped one |
| AC2 | Corrupt floors file; shipped `governance/check-modes.json`; organisation text `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}` | Synthetic plus real file | None | |
| AC3 | Modes files: absent, corrupt, valid for four stages and one invalid or absent stage (5 variants) | Synthetic | None | |
| AC4 to AC9, AC11, AC17 | Stories `S3`, `S3x2`, `S2`, `S4`, `S4g3`, `S5g4`, DoR artefacts, header-less DoR | Synthetic | None | Written to a temp `repoRoot` |
| AC10 | One passing and one failing artefact for `discovery-approved`, `benefit-metric-active`, `test-plan-complete`, `definition-of-done`, `branch-complete` (JSON record) | Synthetic, derived from the fixtures used by `tests/check-gav-s1-gate-advance-validation.js` and `tests/check-cli-outer-loop.js` | None | Builder reads those two files for the accepted shapes |
| AC12 | Real repository files | Existing code | None | |
| AC13 | `tests/fixtures/gac-s10a-old-verdicts.json` | Fixture, generated from the unchanged validators | None | See below |
| AC15 | Tenant dirs: empty; one holding `governance/check-modes.json` with definition of ready `warn` and a floors file of 3 | Synthetic | None | |
| AC16, AC18 | The two exported stage lists; modes files missing and valid | Existing code and synthetic | None | |

### The frozen fixture (dependency on the builder, not a gap in the plan)

Shape the test relies on, because the story fixes the contents loosely:

```
{
  "generatedFrom": "unchanged cli-outer-loop.js",
  "oldRuleVersion": "<12 hex characters: ruleVersion() of the validator before any edit>",
  "entries": [
    {
      "dorPath": "artefacts/<slug>/dor/<name>-dor.md",
      "dorSha256": "<hashRuleText of the file>",
      "storyPath": "artefacts/<slug>/stories/<name>.md",
      "storySha256": "<hashRuleText of the file>",
      "dorVerdict": { "exitCode": 0, "stderr": "...", "checks": [ { "id": "H1", "result": "pass" } ] },
      "definitionCompleteVerdict": { "exitCode": 0, "stderr": "...", "checks": [ ... ] }
    }
  ]
}
```

The generator `tests/fixtures/gac-s10a-generate-old-verdicts.js` is committed in the same commit as the fixture and before any source edit; it walks `artefacts/*/dor/*-dor.md`, keeps files whose `**Story reference:**` header resolves to an existing story, calls `validate(dor, 'definition-of-ready', ROOT)` and `validate(story, 'definition-complete', ROOT)` on the unchanged code and records `exitCode`, `stderr` and `checks`. A review run found 569 of 786 DoR files reach H2 and 52 fail it, so the floors of 40 and 5 are reachable. `oldRuleVersion` is added so the audit NFR can be tested (the story does not list it; recorded in Test gaps).

### PCI / sensitivity constraints

None.

### Gaps

Test data dependency: the frozen fixture does not exist until the builder generates it. It must be generated before any edit to `src/enforcement/cli-outer-loop.js`, as the story says. Owner: the builder of this story. Resolution: first coding task. No data gap blocks the DoR.

---

## Unit Tests

### T1: the shipped platform files hold the expected data (shape check for AC1 to AC3)

- **Verifies:** the story's "New file" bullet
- **Precondition:** Real `governance/platform-floors.json` and `governance/check-modes.json`; platform dir unset (default is `path.resolve(__dirname, '..', '..')` from the module).
- **Action:** Read `governance/platform-floors.json`; call `loadPlatformFloors()`.
- **Expected result:** The file parses to an object with `acceptanceCriteriaMinimum` 3 and `givenWhenThenMinimum` 3. The result has `floors` `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }`, `platformModes` with discovery, benefit-metric, definition and test-plan `warn` and definition-of-ready `block`, and `notices` empty. `LAST_RESORT` deep-equals `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' }` and `STAGE_NAMES` deep-equals the five stage names in the order the story gives.
- **Edge case:** No

### T2: a valid raised floor is used (positive path for AC1)

- **Verifies:** AC1 (a valid file is not mistaken for a corrupt one)
- **Precondition:** Platform dir with floors `{5, 20}` and the shipped modes.
- **Action:** `loadPlatformFloors()`.
- **Expected result:** `floors` is `{5, 20}`; `notices` is empty. A second dir with `{3, 3}` and one with `{20, 20}` also load unchanged (boundaries 3 and 20).
- **Edge case:** Yes

### T3: floors and modes fail independently

- **Verifies:** AC1, AC3
- **Precondition:** (a) corrupt floors with valid modes; (b) valid floors `{5, 5}` with corrupt modes.
- **Action:** `loadPlatformFloors()` for each.
- **Expected result:** (a) floors 3 and 3, notice kind `floors-unreadable` only, modes as shipped. (b) floors 5 and 5, notice kind `modes-unreadable` only, every stage `block`.
- **Edge case:** Yes

### T4: the loader reads once per process (cache)

- **Verifies:** the story's "read once per process and cached" rule; supports the performance NFR
- **Precondition:** Platform dir A with floors 4; load; then overwrite the file on disk with floors 6 without calling a setter.
- **Action:** `loadPlatformFloors()` again; then `resetPlatformCache()` and again.
- **Expected result:** The second call still returns 4; after the reset it returns 6.
- **Edge case:** Yes

### T5 to T18: floors file bad (AC1), one test per row

- **Verifies:** AC1
- **Precondition:** Platform dir with valid shipped modes and the floors file of the row. Rows with a bad value carry a valid sibling of 5 for the other floor.
- **Action:** `loadPlatformFloors()`.
- **Expected result for every row:** `floors` deep-equals `{ acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }`; both are integers (`Number.isInteger`), never `undefined` or `NaN`; `notices` contains one notice whose `kind` is `floors-unreadable`; no `modes-unreadable` notice; modes are the shipped ones.

| Test | Floors file |
|------|-------------|
| T5 | deleted (file absent) |
| T6 | empty file (0 bytes) |
| T7 | `{not json` |
| T8 | `[3,3]` (an array) |
| T9 | `null` |
| T10 | `5` (valid JSON, not an object) |
| T11 | criteria floor `2` (below 3), Given/When/Then `5` |
| T12 | criteria floor `21` |
| T13 | criteria floor `"4"` (a string) |
| T14 | Given/When/Then floor `4.5` |
| T15 | Given/When/Then floor `null` |
| T16 | Given/When/Then floor `2`, criteria `5` |
| T17 | Given/When/Then floor `21`, criteria `5` |
| T18 | `{}` (floors missing; the story is silent, see item 5 and Test gaps; asserted as the same last-resort result) |

- **Edge case:** Yes (each row is a boundary or corruption)

### T19: a corrupt floors file leaves the modes untouched (AC2, loader side)

- **Verifies:** AC2
- **Precondition and action:** Corrupt floors file, shipped modes; call the loader.
- **Expected result:** `platformModes` is the shipped modes and there is no `modes-unreadable` notice. The organisation-text half of AC2 is the integration test IT1 below.
- **Edge case:** No

### T21 to T29: modes file bad (AC3), one test per row

- **Verifies:** AC3
- **Precondition:** Platform dir with valid floors `{3, 3}` (so floors are unaffected) and the modes file of the row.
- **Action:** `loadPlatformFloors()`.
- **Expected result for every row:** every one of the five stages in `platformModes` is `block`, including stages the file marked `warn`; `notices` has one notice of kind `modes-unreadable`; no `floors-unreadable`; floors still `{3, 3}`.

| Test | Modes file |
|------|-----------|
| T21 | deleted |
| T22 | corrupt (`{not json`) |
| T23 | `stages.discovery` is `"strict"`, the other four valid |
| T24 | `stages.benefit-metric` invalid (a number) |
| T25 | `stages.definition` invalid (`null`) |
| T26 | `stages.test-plan` invalid (`"Warn"`, wrong case) |
| T27 | `stages.definition-of-ready` invalid (`""`) |
| T28 | valid for four stages and the fifth key absent (`test-plan` missing) |
| T29 | `{}` and, as a second assertion in this test, `{"stages": []}` (no stages object) |

- **Edge case:** Yes

### T30: the two modes callers agree (supports the "implemented once" rule; covers the untestable `readModesFile`)

- **Verifies:** "`readModesFile(path, stageNames)` implements it once and `readCheckModes(file)` calls it"
- **Precondition:** Three modes files: valid, corrupt, valid for four stages.
- **Action:** For each, call `gate-check-results`'s `readCheckModes(file)` and the loader (via `setModesPath(file)`).
- **Expected result:** The `modes` of `readCheckModes` deep-equal the `platformModes` of the loader for each file, and `readCheckModes` still returns its documented shape `{ modes, failedClosed, problem }` (`failedClosed` true and a non-empty `problem` for the two bad files, false and `null` for the good one).
- **Edge case:** No

### T31: no `settings` leaves a 3-criteria Given/When/Then story passing (AC4)

- **Verifies:** AC4
- **Precondition:** `S3` and `DOR(S3)` in a temp `repoRoot`; platform floors 3 and 3.
- **Action:** `validate(story, 'definition-complete', root)`, then `validate(dor, 'definition-of-ready', root)` (no fifth argument).
- **Expected result:** The first returns `exitCode` 0 and `stdout` starting `validate OK: definition-complete`. In the second, the `checks` entry with id `H2` has result `pass`.
- **Edge case:** No

### T32 and T33: settings 4 and 4 fail the 3-criteria story under `definition-complete` (AC5)

- **Verifies:** AC5
- **Precondition:** `S3` in a temp root; `settings = { acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }`.
- **Action:** T32: `validate(story, 'definition-complete', root, undefined, settings)`. T33: the same with `S4` (4 criteria) and the same settings.
- **Expected result:** T32: `exitCode` 11, `stdout` `''`, `stderr` exactly `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`; the `ac-count` check is `fail`, `out-of-scope` and `complexity-rating` `not-run`. T33: passes (exit 0), so the value is honoured, not just rejected.
- **Edge case:** Yes (T33 is the positive control)

### T34: the same settings fail H2 under `definition-of-ready` (AC6)

- **Verifies:** AC6
- **Precondition:** `DOR(S3)` referencing the 3-criteria story; the same settings.
- **Action:** `validate(dor, 'definition-of-ready', root, undefined, settings)`.
- **Expected result:** `exitCode` 2; `stderr` exactly `H2 FAIL: minimum 4 ACs required, found 3`; `checks`: `H1` pass, `H2` fail, `H3` to `H9` and `H8-ext` `not-run`.
- **Edge case:** No

### T35: a story with 4 criteria, 3 in Given/When/Then form (AC7)

- **Verifies:** AC7
- **Precondition:** `DOR(S4g3)`; settings 4 and 4.
- **Action:** `validate(dor, 'definition-of-ready', root, undefined, settings)`.
- **Expected result:** `exitCode` 2; `stderr` exactly `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.
- **Edge case:** No

### T36 to T38: the alias gives the same result (AC8)

- **Verifies:** AC8
- **Precondition:** Three cases, each run under both gate names with the same `settings`: (a) `DOR(S3)` with settings 4 and 4 (criteria failure); (b) `DOR(S4g3)` with settings 4 and 4 (Given/When/Then failure); (c) `DOR(S3)` with no `settings` (pass).
- **Action:** T36, T37, T38 for (a), (b), (c): call `validate` with `definition-of-ready` and with `dor-signed-off`.
- **Expected result:** `exitCode`, `stderr` and `checks` deep-equal between the two names; `stdout` equal after replacing the gate name. (a) and (b) are failures with the T34 and T35 messages.
- **Edge case:** No

### T39 to T52: invalid settings values become the loader's floor (AC9), one test per row

- **Verifies:** AC9
- **Precondition:** Criteria rows use `S4` (4 criteria, all Given/When/Then) under `definition-complete`; Given/When/Then rows use `DOR(S5g4)` (5 criteria, 4 in Given/When/Then form) under `definition-of-ready` with `acceptanceCriteriaMinimum: 3` set validly so only the Given/When/Then value is under test. The platform dir holds floors 3 and 3 ("floor 3" rows) or `{5, 5}` ("floor 5" rows).
- **Action:** `validate(..., settings)` where the one setting under test is the row's value.
- **Expected result:** floor 3 rows: pass (exit 0, both stories exceed 3). floor 5 rows: criteria rows fail with exactly `DEFINITION_COMPLETE FAIL: minimum 5 ACs required, found 4`; Given/When/Then rows fail with exactly `H2 FAIL: fewer than 5 ACs in Given/When/Then format (found 4)` (the 5-criteria story passes the count check, so only the Given/When/Then message can appear).

| Test | Setting | Value | Floor |
|------|---------|-------|-------|
| T39 | `acceptanceCriteriaMinimum` | `undefined` | 3 |
| T40 | `acceptanceCriteriaMinimum` | `undefined` | 5 |
| T41 | `acceptanceCriteriaMinimum` | `NaN` | 3 |
| T42 | `acceptanceCriteriaMinimum` | `NaN` | 5 |
| T43 | `acceptanceCriteriaMinimum` | `"4"` | 3 |
| T44 | `acceptanceCriteriaMinimum` | `"4"` | 5 |
| T45 | `givenWhenThenMinimum` | `undefined` | 3 |
| T46 | `givenWhenThenMinimum` | `undefined` | 5 |
| T47 | `givenWhenThenMinimum` | `NaN` | 3 |
| T48 | `givenWhenThenMinimum` | `NaN` | 5 |
| T49 | `givenWhenThenMinimum` | `"4"` | 3 |
| T50 | `givenWhenThenMinimum` | `"4"` | 5 |
| T51 | whole `settings` is `{}` | | 5 |
| T52 | whole `settings` is `null` | | 5 |

- **Edge case:** Yes

### T53 to T62: `settings` change nothing for the other gates (AC10), one test per row

- **Verifies:** AC10
- **Precondition:** For each of `discovery-approved`, `benefit-metric-active`, `test-plan-complete`, `definition-of-done` one passing and one failing artefact (8 artefacts); for `branch-complete` one passing record and one failing record (`verifyStatus` not `passed`), each run with no `context`, and with a real `context` `{ featureFolder, storyIds }`. `settings = { acceptanceCriteriaMinimum: 9, givenWhenThenMinimum: 9 }` (values far from the floor so any use would show).
- **Action:** Call `validate` with and without `settings` (the fifth argument), same artefact, gate and context.
- **Expected result:** The two results deep-equal (`exitCode`, `stdout`, `stderr` and `checks`) in every row.

| Test | Gate | Artefact | Context |
|------|------|----------|---------|
| T53 | `discovery-approved` | passing | n/a |
| T54 | `discovery-approved` | failing | n/a |
| T55 | `benefit-metric-active` | passing and failing (two assertions) | n/a |
| T56 | `test-plan-complete` | passing and failing (two assertions) | n/a |
| T57 | `definition-of-done` | passing and failing (two assertions) | n/a |
| T58 | `branch-complete` | passing | none, `settings` given |
| T59 | `branch-complete` | passing | real context, `settings` given |
| T60 | `branch-complete` | failing | none, `settings` given |
| T61 | `branch-complete` | failing | real context, `settings` given |
| T62 | `branch-complete` | any | `settings` given and `context` undefined versus `context` `{}`: `context` is still treated as truthy/falsy as before (a `settings` object never becomes the context) |

- **Edge case:** Yes (T58 to T62 target the `context` truthiness the review found)

### T63 to T65: the default messages are exactly unchanged (AC11)

- **Verifies:** AC11
- **Precondition:** No `settings`; platform floors 3 and 3.
- **Action and expected result (each with `assert.strictEqual` on the whole string, never `includes`):**
  - T63: `S2` under `definition-complete`: `stderr` is `DEFINITION_COMPLETE FAIL: minimum 3 ACs required, found 2`, exit 11.
  - T64: `DOR(S2)`: `stderr` is `H2 FAIL: minimum 3 ACs required, found 2`, exit 2.
  - T65: `DOR(S3x2)`: `stderr` is `H2 FAIL: fewer than 3 ACs in Given/When/Then format (found 2)`, exit 2.
- **Edge case:** No

### T66: no literal threshold of 3 remains in the three comparisons (AC14)

- **Verifies:** AC14
- **Precondition:** Source text of `src/enforcement/cli-outer-loop.js`.
- **Action:** Search for the three exact patterns `acCount < 3`, `acMarkers.length < 3` and `gwtCount < 3`.
- **Expected result:** None found. (The reviewer point about other literals is not automated.)
- **Edge case:** No

### T67 and T68: the platform files are read from the platform, not the tenant root (AC15)

- **Verifies:** AC15 (with the wording problem in item 1)
- **Precondition:** `setPlatformDir(P)` where P has floors `{4, 4}` and the shipped modes; `S3` and `DOR(S3)` written under a tenant dir `T` used as `repoRoot`. Row 1 (T67): `T` has no `governance/` directory. Row 2 (T68): `T/governance/check-modes.json` sets `definition-of-ready` to `warn` and `T/governance/platform-floors.json` says `{3, 3}`.
- **Action:** `validate(story, 'definition-complete', T)` with no settings, then `loadPlatformFloors()`.
- **Expected result:** In both rows: `stderr` is `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3` (the platform floor 4 applies, not 3 from the tenant dir and not a last-resort 3); the loader's `platformModes['definition-of-ready']` is `block`.
- **Edge case:** Yes

### T69 and T70: the stage lists cannot drift (AC16)

- **Verifies:** AC16
- **Precondition:** `STAGE_NAMES` from `platform-floors.js` and `STAGE_GATES` from `gate-check-results.js` (export it for the test if it is not exported; if the builder does not export it the test reads it through `Object.keys` of a modes call; recorded in Test gaps).
- **Action:** T69: compare `STAGE_NAMES` with `Object.keys(STAGE_GATES)`. T70: call `readCheckModes` on a modes file valid for all stages except one stage `STAGE_GATES` has, one stage at a time (five files).
- **Expected result:** T69: same members and same length (and order). T70: each of the five files makes `readCheckModes` fail closed (`failedClosed` true), proving it checks every stage of `STAGE_GATES`.
- **Edge case:** No

### T71 to T75: header-less definition-of-ready with raised settings (AC17)

- **Verifies:** AC17
- **Precondition:** `DOR-noheader` in a temp root; platform floors 3 and 3.
- **Action:** `validate(dor, 'definition-of-ready', root, undefined, settings)` per row.
- **Expected result:**

| Test | settings | Expected |
|------|----------|----------|
| T71 | `{ 4, 4 }` | `exitCode` 2; `stderr` exactly `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`; `checks`: `H1` pass, `H2` fail, the rest `not-run` |
| T72 | `{ 4, 3 }` | the same failure (one value above the floor is enough) |
| T73 | `{ 3, 4 }` | the same failure |
| T74 | `{ 3, 3 }` | exit 0, `H2` to `H9` `not-run`, as today |
| T75 | none | exit 0, the existing skip unchanged |

- **Edge case:** Yes (the exit code 2 for the new failure is assumed to be the existing H2 code; the story does not state it, see Test gaps)

### T76 to T78: the setters clear the cache (AC18)

- **Verifies:** AC18
- **Precondition:** A valid modes file V and a missing path M; two platform dirs A (floors 4) and B (floors 6).
- **Action and expected result:**
  - T76: `setModesPath(M)`; load: every stage `block`, notice `modes-unreadable`. Then `setModesPath(V)`; load: the modes of V, no notice (both results in one process, the first not served again).
  - T77: the same through the re-export in `gate-check-results.js` (`setModesPath` from that module changes what the loader returns), and `setModesPath(null)` restores the shipped file.
  - T78: `setPlatformDir(A)`; load (floors 4); `setPlatformDir(B)`; load (floors 6).
- **Edge case:** Yes

## Integration Tests

### IT1: a corrupt floors file does not stop an organisation raising a minimum (AC2)

- **Verifies:** AC2
- **Components involved:** `platform-floors.js` loader, `tenant-rules.js` `interpretTenantRules` (gac-s10a1)
- **Precondition:** Platform dir with a corrupt floors file and the shipped `check-modes.json`; organisation text `{"schemaVersion":1,"thresholds":{"acceptanceCriteriaMinimum":4}}`.
- **Action:** `const l = loadPlatformFloors(); interpretTenantRules(text, l.floors, l.platformModes)`.
- **Expected result:** `settings.acceptanceCriteriaMinimum` is 4; `settings.givenWhenThenMinimum` is 3; no rejection; the platform modes are the shipped ones.

### IT2: an organisation cannot go below the last resort even with a corrupt floors file (AC2, security)

- **Verifies:** AC2
- **Components involved:** the same
- **Precondition:** The same dir; organisation text with criteria 2.
- **Action:** As IT1.
- **Expected result:** Criteria minimum 3; one rejection with reason `is below the platform floor of 3`.

### IT3 and IT4: the sibling suites still pass with the templated messages (AC11)

- **Verifies:** AC11 (the story's touchpoints bullet; regression guards that pass before the story)
- **Components involved:** `tests/check-gac-s4-web-check-results.js`, `tests/check-gav-s1-gate-advance-validation.js`, the validator
- **Precondition:** None (run as child processes with `process.execPath`, working directory `ROOT`).
- **Action:** IT3 runs the first file; IT4 runs the second.
- **Expected result:** Each exits 0.

### IT5 and IT6: the check list and the two named tests agree with the edited validator (AC12)

- **Verifies:** AC12 (a regression guard that passes before the story and fails if the quoted lines are left stale)
- **Components involved:** `scripts/check-gate-list.js`, `governance/check-list.json`, `tests/check-cli-outer-loop.js`
- **Precondition:** None.
- **Action:** IT5 runs the one named command, `node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js`, as a child process through the shell. IT6 reads `governance/check-list.json` and asserts the note near its line 176 contains the words "3 by default, raised by an organisation's rule file" (this part fails before the story).
- **Expected result:** IT5: exit 0 and the output of `check-gate-list.js` contains `OK`. IT6: the phrase is present.

### IT7: the frozen fixture is intact and well formed (AC13)

- **Verifies:** AC13
- **Components involved:** `tests/fixtures/gac-s10a-old-verdicts.json`, `hashRuleText`
- **Precondition:** The fixture exists.
- **Action:** Parse it; check every entry has the six fields of the shape above, both hashes are 64 lower-case hexadecimal characters, and `oldRuleVersion` has 12 hexadecimal characters.
- **Expected result:** All hold; at least 40 entries; at least 5 entries have a `dorVerdict.exitCode` of 2 (H2).

### IT8: every matching entry gives the old verdict on the new code (AC13)

- **Verifies:** AC13
- **Components involved:** the real validators, real repository artefacts, `hashRuleText`
- **Precondition:** The fixture. The comparison is a function `compareFixture(fixture, root)` in the test file returning `{ matching, h2Failing, mismatches }` so IT9 can test it.
- **Action:** For each entry whose DoR file and story still exist and whose two `hashRuleText` values still match, call `validate(dor, 'definition-of-ready', ROOT)` and `validate(story, 'definition-complete', ROOT)` with no `settings` and compare `exitCode`, `stderr` and `checks` with the recorded verdicts.
- **Expected result:** `mismatches` is empty; `matching` is at least 40 and the number of matching entries whose recorded DoR verdict failed H2 is at least 5; otherwise the test fails (it never skips and never regenerates).

### IT9: the floors of 40 and 5 are themselves enforced (AC13)

- **Verifies:** AC13 ("the test fails when fewer than 40 entries match or fewer than 5 matching entries fail H2")
- **Components involved:** `compareFixture`
- **Precondition:** Synthetic in-memory fixtures built from IT7's fixture: (a) 39 matching entries; (b) 40 matching entries with only 4 failing H2; (c) 40 matching entries with 5 failing H2; (d) one entry with a deliberately wrong recorded verdict.
- **Action:** Run the threshold decision on each.
- **Expected result:** (a) fail, (b) fail, (c) pass, (d) reports exactly one mismatch.

## NFR Tests

### T79: the loader adds under 5 milliseconds per validator call (Performance)

- **NFR addressed:** Performance
- **Measurement method:** Load once (warm), then time 200 `validate(story, 'definition-complete', root)` calls with and without the loader path (a no-`settings` call reads floors from the cache); compute the average added per call as the difference of the two averages, and also time one uncached `loadPlatformFloors()` after `resetPlatformCache()`.
- **Pass threshold:** Average added per call under 5 milliseconds; the uncached load under 5 milliseconds.
- **Tool:** Node (`process.hrtime.bigint()`)

### T80: a corrupt platform file only makes the platform stricter (Security)

- **NFR addressed:** Security
- **Measurement method:** For each of 12 corrupt floors files (T5 to T18 inputs) and 8 corrupt modes files (T21 to T29 inputs), load.
- **Pass threshold:** In every result both floors are at least `LAST_RESORT`'s 3 and no stage is `warn` unless the file validly said so for a valid file (so for every corrupt modes file all five are `block`). No result is weaker than the last resort.
- **Tool:** Node

### T81: the rule version of results recorded after this story differs (Audit)

- **NFR addressed:** Audit
- **Measurement method:** Call `ruleVersion()` from `gate-check-results.js` and compare it with `oldRuleVersion` stored in the frozen fixture.
- **Pass threshold:** They are different (fails before the story, because the validator file is still the one the fixture recorded).
- **Tool:** Node

---

## Out of Scope for This Test Plan

- The pure function and the organisation's file text (gac-s10a1).
- Reading the organisation's file from any place, and passing settings at any call site (gac-s10c1a, gac-s10c1b, gac-s10c3).
- Modes in the validators; the web applying modes (gac-s10c2); switching platform modes (gac-s6).
- Rendering of any notice (gac-s10b2b, gac-s10c4b); recording notices (gac-s10b2a).
- Direct tests of `readModesFile` (return shape unstated, see item 3).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| Directory layout read by `setPlatformDir(dir)` is assumed to be `<dir>/governance/...` | The story says the loader reads `governance/platform-floors.json` and `governance/check-modes.json` "from the platform install directory" but does not say whether `setPlatformDir` takes the install root or the `governance` folder | If the builder chooses the folder, only the test helper that builds temp dirs changes; the DoR should settle it |
| A floors file `{}` (floor keys missing) is not named by the story | AC1 lists "a floor that is not an integer" | T18 asserts the fail-closed result; remove if the owner says otherwise |
| A `settings` value of 4 when the platform floor is 5 | See item 6 | Not tested; settle in the story |
| Exit code of the AC17 failure | The story says "check H2 fails" | T71 asserts 2 (the existing H2 exit code), consistent with the other H2 failures |
| `STAGE_GATES` is not exported from `gate-check-results.js` today | AC16 needs it | Builder exports it, or the test derives the list through `readCheckModes` (T70 covers behaviour either way) |
| The fixture's `oldRuleVersion` is not in the story's field list | Needed for T81 | The generator adds it; a missing field fails IT7 and T81 |
| IT3, IT4, IT5 run whole existing suites as child processes and take time | Touchpoints named in the story | Run once each; they are independent of the rest |
| Living artefacts drift and the fixture eventually stops matching | Stated by the story | IT8 fails (does not skip) when fewer than 40 entries match; regeneration is a reviewed pull request by the platform owner |
| Windows and Linux line endings change the raw bytes of the same file | The fixture uses `hashRuleText` | IT7 and IT8 use only `hashRuleText`, never raw hashes |
| T62 relies on how the builder tests `context` truthiness | The story says `context` keeps its meaning | The row compares behaviour with and without `settings`, not internal names |
