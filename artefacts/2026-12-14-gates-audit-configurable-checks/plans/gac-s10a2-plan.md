# Hold the platform floors as data and let the definition validators take organisation settings, with unchanged verdicts proven — Implementation Plan

> **For agent execution:** single session, /tdd task by task. The fixture task comes first and is committed on its own before any source edit.

**Goal:** Make every test in the gac-s10a2 test plan pass, writing the failing tests first, with no scope beyond the story's ACs (Acceptance Criteria) and with every existing verdict unchanged.
**Branch:** `feature/gac-s10a2`
**Worktree:** `.worktrees/gac-s10a2`
**Test command:** `node tests/check-gac-s10a2-platform-floors-and-validator-settings.js`. The full suite is not run in this worktree (it runs `git pull` and `git commit`). Also run `node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js`, `tests/check-gac-s4-web-check-results.js`, `tests/check-gav-s1-gate-advance-validation.js`, `tests/check-gac-s1-check-list.js`, the tests that read `governance/check-list.json`, `node scripts/check-pipeline-state-integrity.js` and `node scripts/ci-lint.js`.

---

## File map

```
Create:
  tests/fixtures/gac-s10a-generate-old-verdicts.js      — one-off generator, run once against the UNCHANGED validators (Task 1)
  tests/fixtures/gac-s10a-old-verdicts.json             — the frozen fixture (Task 1, committed alone, before any source edit)
  src/enforcement/platform-floors.js                    — loader, LAST_RESORT, STAGE_NAMES, readModesFile, setPlatformDir, setModesPath, resetPlatformCache
  governance/platform-floors.json                       — { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3 }
  tests/check-gac-s10a2-platform-floors-and-validator-settings.js — T1 to T81 and IT1 to IT9 of the test plan
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10a2-plan.md — this plan
Edit:
  src/enforcement/cli-outer-loop.js                     — validate gains a fifth parameter `settings`; three comparisons templated; header-less H2 rule
  src/web-ui/modules/gate-check-results.js              — readCheckModes calls readModesFile; setModesPath re-exported from platform-floors.js (minimal)
  governance/check-list.json                            — re-quote the two H2 quotes, the web note near line 176, re-point moved line numbers
Read only: src/enforcement/tenant-rules.js (hashRuleText), scripts/check-gate-list.js, src/enforcement/check-list.js, tests named in the contract.
```

Model class for every task: balanced.

## Interfaces

```js
// platform-floors.js
LAST_RESORT = { acceptanceCriteriaMinimum: 3, givenWhenThenMinimum: 3, mode: 'block' }
STAGE_NAMES = ['discovery', 'benefit-metric', 'definition', 'test-plan', 'definition-of-ready']
readModesFile(path, stageNames) -> { modes, failedClosed, problem }   // problem is null, or "governance/check-modes.json <why>, so every stage blocks"
loadPlatformFloors() -> { floors, platformModes, notices }            // cached; notices kinds floors-unreadable, modes-unreadable
setPlatformDir(dir|null), setModesPath(file|null), resetPlatformCache()   // both setters clear the cache
getModesPath()                                                        // the stored path (internal helper, used by readCheckModes)
// cli-outer-loop.js
validate(artefactPath, gateName, repoRoot, context, settings)
```

## Decisions made while planning (not stated in the story)

- `setPlatformDir(dir)`: `dir` is the install root; files are `<dir>/governance/platform-floors.json` and `<dir>/governance/check-modes.json` (DoR decision W5). The default is `path.resolve(__dirname, '..', '..')`. `setModesPath(file)` overrides only the modes file; `null` restores `<platform dir>/governance/check-modes.json`.
- Floors file `{}` or a missing key counts as a bad floor (last resort). A floors file is read with a leading byte order mark removed.
- Settings: a value that is not an integer from 3 to 20 becomes the loader's floor; an integer below the floor is raised to it. Minimums are resolved only for `definition-complete`, `definition-of-ready` and `dor-signed-off`, so the other gates never touch the loader.
- The new header-less failure uses the existing H2 exit code (2), marks `H2` as the failing check and leaves later checks `not-run`.
- Fixture extension (not in the story's field list): besides the six listed fields and `oldRuleVersion`, each entry carries `dependencies`, a map from the DoR's referenced test plan and review artefact paths to `hashRuleText` of the file (or `absent`). Those two files are read by checks H3 and H7 of the same validator run, so a later edit to either would change an old verdict for a reason that is not a rule change; an entry whose dependency hashes no longer match is not counted as matching. This keeps the comparison honest for living artefacts and does not change the six listed fields.
- The fixture is generated with the unchanged validators, keyed on `hashRuleText` (BOM removed, CRLF turned into LF) so a Windows working copy and the Linux runner agree. Test reads of committed text files normalise CRLF to LF before comparing.

---

## Tasks (each: failing test, run RED, minimal code, run GREEN)

### Task 1: generate and commit the frozen fixture FIRST (AC13)
Write `tests/fixtures/gac-s10a-generate-old-verdicts.js`. It requires only the unchanged `validate`, `hashRuleText` and `ruleVersionOf`. It walks `artefacts/*/dor/*-dor.md`, keeps files whose `**Story reference:**` header resolves to an existing story, calls `validate(dor, 'definition-of-ready', ROOT)` and `validate(story, 'definition-complete', ROOT)` and records `exitCode`, `stderr` and `checks`, in sorted path order. Run it once. Confirm `git status` shows no edit to `src/`. Commit the generator and the fixture alone, with a message saying they were generated from the unchanged validators before any source edit. No test is written for this task (the test of the fixture is IT7 and IT8 in Task 9); the evidence is the commit order.

### Task 2: the test file skeleton, helpers and the shape checks (T1 to T4, T69)
Failing tests first: the shipped files, positive floors, independent failure, caching, stage lists equal. RED because `platform-floors.js` does not exist. Code: `governance/platform-floors.json` and the loader with `LAST_RESORT`, `STAGE_NAMES`, `loadPlatformFloors`, cache and `resetPlatformCache`.

### Task 3: floors fail closed (AC1, AC2 loader side; T5 to T19, T80 floors part, IT1, IT2)
Table-driven tests, one per row. Code: strict floor reader (integer 3 to 20, object), `floors-unreadable` notice, both floors fall back together.

### Task 4: modes fail closed (AC3; T21 to T29, T80 modes part)
Code: `readModesFile(path, stageNames)`, `modes-unreadable` notice, every stage `block`.

### Task 5: the setters and the single modes path (AC18, AC16; T76 to T78, T70)
Code: `setPlatformDir`, `setModesPath`, `getModesPath`, both clear the cache.

### Task 6: wiring `gate-check-results.js` (AC16, T30, T77)
Its own task. Edit `src/web-ui/modules/gate-check-results.js` minimally: `readCheckModes(file)` calls `readModesFile(file || getModesPath(), Object.keys(STAGE_GATES))` and returns the same shape; `setModesPath` is re-exported from `platform-floors.js`; the local path variable is removed. Run `tests/check-gac-s4-web-check-results.js` (it calls `setModesPath` with several files in one process).

### Task 7: the validators take settings (AC4 to AC11, AC14, AC15, AC17; T31 to T75, T62, T66)
Tests first (RED: no fifth parameter, literal 3 present). Edit `cli-outer-loop.js`: add `settings` to `validate`; resolve minimums for the three gates with a helper that reads the loader; template the three comparisons; add the header-less rule. Run `node scripts/check-gate-list.js && node tests/check-cli-outer-loop.js` after the edit.

### Task 8: the check list (AC12; IT5, IT6)
Re-quote the two H2 lines, update the web note, re-point the line numbers of every entry that cites `cli-outer-loop.js`. Run `node scripts/check-gate-list.js`, `tests/check-gac-s1-check-list.js` and the other tests that read `governance/check-list.json`.

### Task 9: the fixture comparison, the performance, the audit and sibling suites (AC13, AC11; IT3, IT4, IT7 to IT9, T79, T81)
`compareFixture(fixture, root)` in the test file, thresholds 40 and 5 (fail, never skip, never regenerate), the synthetic threshold cases, then the timing and rule version tests. Show that every frozen verdict is unchanged.

### Task 10: verify completion
Run every test named in "Test command", `scripts/check-gate-list.js`, `scripts/check-pipeline-state-integrity.js`, `scripts/ci-lint.js`; scan for conflict markers; confirm `git status` shows only the allowed files.

## Commit order

1. The fixture and its generator (alone).
2. The plan and the failing tests plus the loader and its data (Tasks 2 to 5).
3. The `gate-check-results.js` wiring (Task 6).
4. The validators, the check list and the remaining tests (Tasks 7 to 9).
