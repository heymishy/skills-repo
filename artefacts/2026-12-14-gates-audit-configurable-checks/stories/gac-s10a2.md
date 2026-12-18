## Story: Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven

**Story ID:** gac-s10a2
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e4-organisations-configure.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`
**Domain:** [enforcement]

## User Story

As a **platform owner**,
I want to **keep the platform's minimum numbers and modes in data files, fail closed when they are unreadable, and let the two threshold validators take settings without changing any existing verdict**,
So that **an organisation's raised numbers can later reach the validators and no existing story's pass or fail changes meanwhile**.

## Benefit Linkage

**Metric moved:** Metric 2 (the diagram matches what actually runs); Tier 3 metric (no edit takes effect below a platform floor)
**How:** It turns the three hard-coded minimums into data with a fail closed last resort, adds the settings parameter the web, the command line and CI will use, and proves with a frozen fixture that nothing changes with no organisation file.

## Architecture Constraints

- ADR-013 (architecture decision record 13: rules are interpreted only in the shared governance package, `src/enforcement/`). `src/enforcement/platform-floors.js` holds the loader `loadPlatformFloors()`, the constant `LAST_RESORT = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' }` (the only platform numbers left in code), the stage list `STAGE_NAMES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready']`, `readModesFile(path, stageNames)` (one signature; the caller supplies the stage names) returning `{ modes, failedClosed, problem }`, the shape `readCheckModes` already has (`modes` maps each stage to `warn` or `block`; one invalid value sets `failedClosed` and makes every stage `block`), so `readCheckModes` returns it unchanged and `loadPlatformFloors` turns a `problem` into the `modes-unreadable` notice and the test seams `setPlatformDir(dir)`, `setModesPath(file)` and `resetPlatformCache()`. `setModesPath` is exported from this module only; `gate-check-results.js` re-exports it, so there is one stored path. Both `setModesPath` and `setPlatformDir` clear the cache, because the existing test calls `setModesPath` with different files within one process. It returns `{ floors, platformModes, notices }` for `interpretTenantRules` (gac-s10a1). It is the only code in the two stories that touches a file.
- **Where the platform files are read from.** The loader reads `governance/platform-floors.json` and `governance/check-modes.json` from the platform install directory derived from the module (`path.resolve(__dirname, '..', '..')`), never from the repository root being judged: the web's `getRepoRoot(req)` can be a per-tenant directory (`WUCE_TENANT_ROOT_BASE`) with no `governance/` files, and a tenant checkout carrying its own `check-modes.json` with `warn` for definition of ready must not lower the platform's mode. The command line's working copy is the platform checkout, so it passes nothing and reads the same directory. The result is read once per process and cached (`resetPlatformCache()` for tests), because `validate` is called many times. `setModesPath(file)` is the one seam for the modes file, the one `tests/check-gac-s4-web-check-results.js` (line about 384) uses today: it overrides the path for the loader and for `readCheckModes` alike, so there is one modes source at runtime.
- **The stage list.** `STAGE_NAMES` lives in `platform-floors.js` because `src/enforcement/` cannot import a web module (ADR-013 direction); `STAGE_GATES` stays in `src/web-ui/modules/gate-check-results.js`, and `readCheckModes` passes `Object.keys(STAGE_GATES)`. A test asserts the two lists are equal, so they cannot drift when a stage is added.
- **Header-less definition-of-ready artefacts (owner decision, option b, 2026-12-18).** Check H2 is skipped when the DoR artefact has no story reference header. When `settings` carry an acceptance criteria or Given/When/Then minimum above the loader's floor and the artefact has no header, check H2 fails with `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`. With no `settings`, or values at the floor, the existing skip is unchanged (the platform behaviour for header-less files is not changed by this feature).
- **Notice texts.** The `floors-unreadable` notice text is `the platform's own floors file could not be read; the last resort values 3, 3 and block are in force`; the `modes-unreadable` notice text is `the platform's own modes file could not be read; every stage is block`. When either floor is bad, both floors fall back to the last resort numbers, even if the sibling floor is valid (for example 5).
- **New file.** `governance/platform-floors.json` holds `{ "acceptanceCriteriaMinimum": 3, "givenWhenThenMinimum": 3 }`. Platform modes stay in `governance/check-modes.json`; the floors file has no key for it (the loader reads the modes from `check-modes.json` through `readModesFile` and does not duplicate them in the floors file).
- **Fail closed on missing platform data.** When the floors file is missing, unreadable, not valid JSON, not an object, or holds a floor that is not an integer from 3 to 20, the loader returns the last resort numbers and a notice of kind `floors-unreadable`. When `governance/check-modes.json` is missing, unreadable, not valid JSON, or lacks a valid `warn` or `block` for any stage, then **every stage** is `block` (one bad value blocks all stages) and a notice of kind `modes-unreadable` is returned. This is the rule `readCheckModes` in `src/web-ui/modules/gate-check-results.js` already follows. `readModesFile(path, stageNames)` implements it once and `readCheckModes(file)` calls it keeping its own return shape (gac-s10c2). The last resort is the current floor, not the floor in a corrupt file: if the platform raised a floor to 5 and the file is then corrupted, 3 applies (accepted).
- **How validators receive settings (a separate parameter; `context` is untouched).** `validate(artefactPath, gateName, repoRoot, context, settings)` in `src/enforcement/cli-outer-loop.js` gains a fifth optional parameter `settings`, `{ acceptanceCriteriaMinimum, givenWhenThenMinimum }`. `context` keeps its meaning (the branch-complete gate tests it for truthiness and reads `context.featureFolder` and `context.storyIds`), so no caller builds a settings-only `context`. Both gate names that run definition of ready read `settings`: `definition-of-ready` and its alias `dor-signed-off` (they fall through to the same code); so does `definition-complete`. Every other gate ignores it. Without `settings` the validator uses the platform values from the loader. A value that is not an integer from 3 to 20 (`undefined`, `NaN`, `"4"`) becomes the platform floor from the loader (3 by default, or the raised floor if the platform raised one; the last resort 3 applies only when the floors file is itself unreadable). An integer from 3 to 20 that is below the loader's floor (for example 4 when the platform floor is 5) is raised to the floor, so a direct caller cannot go below it; the no-weakening guarantee lives in `interpretTenantRules` and no caller may pass anything except values from its result. Validators take no modes (modes are applied by the web, gac-s10c2).
- **Messages keep their text.** The three comparisons in `src/enforcement/cli-outer-loop.js` (lines about 229, 643 and 660) are templated so the text for the default value is unchanged: `DEFINITION_COMPLETE FAIL: minimum ${n} ACs required, found ${count}`, `H2 FAIL: minimum ${n} ACs required, found ${count}` and `H2 FAIL: fewer than ${n} ACs in Given/When/Then format (found ${count})`. Check H2 returns at its first failure, so each message needs its own story shape: a story with 3 criteria and a criteria minimum of 4 gives the first; a story with 4 criteria of which 3 are in Given/When/Then form and a Given/When/Then minimum of 4 gives the third.
- **Touchpoints.** `governance/check-list.json` quotes the H2 line verbatim (the two quotes are at lines about 1146 and 1189 of that json file; it does not quote the `DEFINITION_COMPLETE FAIL` line) and `src/enforcement/check-list.js` and `scripts/check-gate-list.js` fail when a cited line moves or stops quoting the text; every other entry citing `cli-outer-loop.js` may shift line number. The contract names `governance/check-list.json` (quotes, line numbers and the note near line 176, now "3 by default, raised by an organisation's rule file"), `tests/check-cli-outer-loop.js` (T8c and T9c look for `minimum 3 ACs required`), `tests/check-gac-s4-web-check-results.js` and `tests/check-gav-s1-gate-advance-validation.js` (both contain `minimum 3 ACs` or `DEFINITION_COMPLETE FAIL`) and the test that runs `node scripts/check-gate-list.js`. `ruleVersion()` hashes the whole validator file, so every result recorded afterwards carries a new rule version, which is expected.
- **The frozen fixture.** `tests/fixtures/gac-s10a-old-verdicts.json`, generated once by a one-off script (committed beside it) from the unchanged validators before any source edit, keyed on the definition-of-ready artefacts that reach check H2 (the files `artefacts/*/dor/*-dor.md` whose story reference header resolves to a story file). Both SHA-256 values (the DoR file's and the referenced story's) are hashes of the text after removing a byte order mark and turning CRLF into LF, computed by `hashRuleText` exported from `src/enforcement/tenant-rules.js` (gac-s10a1), because the same committed file has CRLF bytes in a Windows working copy (`core.autocrlf` true) and LF bytes on the Linux CI runner and raw hashes would never match across machines. Each entry holds the DoR file's path and hash, the referenced story's path and hash, the old verdict at definition of ready and the old verdict of the definition-complete gate on that story. Living files drift, so the coverage floor stops silent erosion: the test fails (not skips) when fewer than 40 entries still match, or fewer than 5 matching entries fail H2. The platform owner regenerates the fixture, in a reviewed pull request, only when the matching count falls to within 10 of the floor; the test never regenerates it.
- Product constraints 2 and 5 as in gac-s10a1.

## Dependencies

- **Upstream:** gac-s10a1
- **Downstream:** gac-s10b1a, gac-s10c1a, gac-s10c1b, gac-s10c3

## Acceptance Criteria

**AC1:** Given `governance/platform-floors.json` deleted, empty, corrupt, an array, or holding a floor that is not an integer from 3 to 20 (one table-driven test, one row per case), When `loadPlatformFloors` runs, Then it returns both floors as 3 (when either floor is bad both fall back, even if the sibling is valid, for example 5) and a notice of kind `floors-unreadable` with the text above, never `undefined` or `NaN`.

**AC2:** Given a corrupt floors file, the platform modes as shipped in `governance/check-modes.json` and an organisation file raising the criteria minimum to 4, When the loader and `interpretTenantRules` run, Then the effective criteria minimum is 4.

**AC3:** Given `governance/check-modes.json` deleted, corrupt, or valid for four of the five `STAGE_NAMES` and invalid for the fifth (one row each), When `loadPlatformFloors` runs, Then every stage is `block` and a notice of kind `modes-unreadable` is returned.

**AC4:** Given `validate` with no `settings` and a story with 3 acceptance criteria all in Given/When/Then form, When it runs `definition-complete` and then check H2, Then both pass (the platform values 3 and 3 apply).

**AC5:** Given `settings` `{ acceptanceCriteriaMinimum: 4, givenWhenThenMinimum: 4 }` and a story with 3 acceptance criteria, When `validate` runs the `definition-complete` gate, Then it fails with `DEFINITION_COMPLETE FAIL: minimum 4 ACs required, found 3`.

**AC6:** Given the same `settings` and the same 3-criteria story, When `validate` runs a DoR artefact for it under the name `definition-of-ready`, Then check H2 fails with `H2 FAIL: minimum 4 ACs required, found 3`.

**AC7:** Given the same `settings` and a story with 4 criteria of which 3 are in Given/When/Then form, When `validate` runs its DoR artefact, Then check H2 fails with `H2 FAIL: fewer than 4 ACs in Given/When/Then format (found 3)`.

**AC8:** Given the alias, When the same call is made under the name `dor-signed-off`, Then the exit code, the error text and the per-check list (`checks`) equal those under `definition-of-ready` (the `stdout` pass line names the gate and is excluded from "the same").

**AC9:** Given a value in `settings` that is `undefined`, `NaN` or `"4"`, When `validate` runs, Then the loader's floor is used for that value: 3, and 5 when the test floors file says 5; and a value of 4 when the floor is 5 is raised to 5.

**AC10:** Given the `branch-complete` gate, When `validate` is called with `settings` and no `context`, and with `settings` and a real `context`, Then the verdicts equal those of the same calls without `settings`, and discovery, benefit-metric, test-plan and definition-of-done give the same result with and without `settings`.

**AC11:** Given the default value, When the three templated comparisons fail, Then each message equals the text above character for character (exact equality, not substring).

**AC12:** Given the edits to `cli-outer-loop.js`, When `node scripts/check-gate-list.js` and the tests T8c and T9c in `tests/check-cli-outer-loop.js` run (one named command: `node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js`), Then both pass with the updated `governance/check-list.json`.

**AC13:** Given the frozen fixture, When the comparison test runs over every entry whose DoR file and story hashes still match, Then every verdict equals the fixture, and the test fails when fewer than 40 entries match or fewer than 5 matching entries fail H2.

**AC14:** Given `src/enforcement/cli-outer-loop.js`, When a scan looks for the exact three patterns `acCount < 3`, `acMarkers.length < 3` and `gwtCount < 3`, Then none is found (a reviewer point beyond that: no other literal 3 in a threshold comparison).

**AC15:** Given `validate(path, gate, tenantDir)` called with a tenant root directory that has no `governance/` files, and in a second row one whose `check-modes.json` sets definition of ready to `warn`, When it runs, Then the platform's own floors apply to the validator (a platform floor of 4 set with `setPlatformDir` is enforced), and `loadPlatformFloors()` called afterwards still reports definition of ready as `block` (the mode is asserted through the loader, because validators take no modes).

**AC16:** Given `STAGE_GATES` in `gate-check-results.js` and `STAGE_NAMES` in `platform-floors.js`, When a test compares them, Then they are equal.

**AC17:** Given a definition-of-ready artefact with no story reference header and `settings` of 4 and 4 (above the floor 3), When `validate` runs, Then check H2 fails with `H2 FAIL: the definition-of-ready artefact has no story reference header, so the organisation's minimum cannot be checked`; and with no `settings` it is skipped as today.

**AC18:** Given `setModesPath` called with a missing file and then with a valid file in one process, When `loadPlatformFloors` runs after each, Then the first result is every stage `block` and the second the valid modes (both setters clear the cache).

## Out of Scope

- The pure function (gac-s10a1); reading the organisation's file from any place; passing settings at any call site (gac-s10c1a, gac-s10c1b, gac-s10c3).
- Modes in the validators (the web applies modes, gac-s10c2).
- Switching the platform's own modes (gac-s6).

## NFRs

- **Performance:** The loader adds under 5 milliseconds to a validator call.
- **Security:** A corrupt platform file can only make the platform stricter, never weaker than the last resort.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Rule versions of results recorded after this story differ from earlier ones, by design.

## Complexity Rating

**Rating:** 3
**Reason:** It touches the numbers that decide pass or fail on every existing story, a fixture generated before the edit, and the check list that quotes the changed lines.
**Scope stability:** Stable

## Review findings answered

Run 1 (`review/gac-s10a-review-1.md`): 1-H1 (floors file fails open): AC1 to AC3. 1-M1 (interface and call sites): "How validators receive settings" and AC4 to AC8. 1-M4 (old verdicts not testable): AC13 (fixture), AC11 (messages). 1-M5 (check-list and test touchpoints, rule version): "Touchpoints" and AC12.
Run 2 (`review/gac-s10a-review-2.md`): 2-M1 (`context` is a truthiness flag): the separate parameter and AC10. 2-M3 (fixture cannot reach H2): the DoR-file keyed fixture and AC13. 2-L3 (validator guards only 3 to 20): the settings bullet and AC9. 2-L4 (last resort is the current floor): accepted in the fail closed bullet. 2-L6 (AC14 three things): AC11 and AC12 are separate. 2-L5: the notices are shown and recorded by gac-s10b2a and gac-s10c4b.
Run 3 (`review/gac-s10a-review-3.md`): 3-M1 (impossible two-message AC): AC5 to AC7, each with its own story shape. 3-M2 (alias): AC8. 3-M3 (partly bad modes file): one rule, every stage blocks, AC3. 3-M4 (size): the split. 3-L1 (line numbers are lines of the json): the touchpoints bullet. 3-L3 (who regenerates the fixture): the fixture bullet. 3-L4 (value guard is 3): AC9.
Run 4 (`review/gac-s10a2-review-4.md`): 4-M1 (fixture hashes differ between Windows and Linux): the fixture bullet hashes the normalised text with `hashRuleText`. 4-M2 (platform files anchored at the checkout being judged): "Where the platform files are read from", AC15, and the single modes seam `setModesPath`. 4-M3 (stage list): "The stage list" and AC16. 4-L1 (AC4 no observable outcome): AC4. 4-L2 (AC12 two outcomes; AC14 breaks on refactors): AC12 is one named command, AC14 scans the three exact patterns. 4-L3 (other tests asserting the strings): named in the touchpoints bullet. 4-L4 (which modes fixture): AC2. 4-L5 (217 of 786 DoR files have no story header, so H2 does not run for them): noted here and carried to gac-s10c1a.
Run 5 (`review/gac-s10a2-review-5.md`): 5-M1 (setters must clear the cache): the setters bullet and AC18. 5-M2 (`hashRuleText` undefined in gac-s10a1): defined there. 5-L1 (one `readModesFile` signature; AC15 root): `readModesFile(path, stageNames)` everywhere; AC15 runs through `validate(path, gate, tenantDir)`. 5-L2 (two exporters of `setModesPath`): `platform-floors.js` owns it, `gate-check-results.js` re-exports it. 5-L3 (invalid `settings` value returns the constant 3): it now returns the loader's floor (AC9). Owner decision (header-less files, option b): the bullet and AC17. PARTLY item 4-M1 (fixture hashes): complete once `hashRuleText` exists in gac-s10a1.
Run 6 (test plan, `test-plans/gac-s10a2-test-plan.md`): AC15 asserts the mode through the loader, not `validate`; AC8 defines "the same"; `readModesFile`'s return shape, the absence of a modes-source key in the floors file, the sibling-floor rule, the notice texts and the raise of a below-floor settings value are stated. The raise of a below-floor value is the story author's choice for the owner to confirm.
Answered rather than fixed: none.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
