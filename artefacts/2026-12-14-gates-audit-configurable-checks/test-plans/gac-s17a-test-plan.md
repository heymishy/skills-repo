## Test Plan: Record each check's result in the repository when the command line passes a stage

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e2-see-what-was-applied.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21
**Review status:** PASS, run 2 (`review/gac-s17a-review-2.md`; 0 HIGH, 0 MEDIUM). Run 1 found 1 HIGH (1-H1, an unreachable clause in AC7) and 3 MEDIUM findings, all applied to the story.

Tests are specifications written before the code. Abbreviations: AC (acceptance criterion), NFR (non-functional requirement), DoR (definition of ready), JSON (JavaScript object notation).

**Proposed test file (one new):** `tests/check-gac-s17a-record-checks.js` (plain Node, built-in `assert`, local `test(name, fn)` collector). Every test builds a temporary repository folder under `os.tmpdir()` holding a `.github/pipeline-state.json` with one feature and one story and the artefact files a gate needs (built by helper functions in the test from the real passing and failing artefact samples already used by `tests/check-gac-s10c1b-cli-thresholds.js`, read live and not copied), calls the real `gateAdvance` and removes the folder in a `finally`. It writes nothing under `tests/` or the repository.

**Rules that shape every test here:** no network, no `git` command (a worktree test must not commit); live source only; CRLF normalised before text matching; well under 30 seconds alone; the file does not require any web route.

**Existing tests that must be run alone before the pull request:** `tests/check-gac-s10c1b-cli-thresholds.js` (87 to 107 seconds alone before the speed-up of tsu-s1; the builder measures it), `tests/check-cdg7-gate-advance.js`, `tests/check-gav-s1-gate-advance-validation.js`, `tests/check-css-s1-gate-advance-integration.js`, `tests/check-css-s3-last-synced-bookkeeping.js`, `tests/check-css-s4-gate-vocabulary.js`, `tests/check-ils-s1-inner-loop-record.js`, `tests/check-pcr-s1-pipeline-state-scope.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s2-gates-view.js` (edited: one quoted sentence), and `node scripts/check-pipeline-state-integrity.js` and `node scripts/check-gate-list.js`. A file that fails is first compared with current master; `check-pcr-s1-test-runner` is a known load-sensitive timing test.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | Schema accepts the record in both story shapes; rejects `passed` and unknown properties | 5 (T1 to T5) | - | - | - | - | green |
| AC2 | A passing gate records every check in order with the listed fields; other fields equal `advance` alone | - | 4 (T6 to T9) | - | - | - | green |
| AC3 | `not-run` recorded as `not-run` | - | 1 (T10) | - | - | - | green |
| AC4 | Failed or refused gate records nothing, state byte-identical, results unchanged | - | 5 (T11 to T15) | - | - | Regression guard: passes today for the unchanged parts | green |
| AC5 | Same names and results as `validate()`; same rule version as the web | - | 3 (T16 to T18) | - | - | - | green |
| AC6 | Re-run replaces only that gate's entry; nothing else changes | - | 3 (T19 to T21) | - | - | - | green |
| AC7 | Record write fails or state unreadable: the fixed line, exit code kept | - | 3 (T22 to T24) | - | - | - | green |
| AC8 | `advance` and `validate` record nothing | - | 2 (T25, T26) | - | - | Regression guard | green |
| AC9 | Limits text and check list note updated; quoting test updated; check list tests pass | 3 (T27 to T29) | - | - | - | - | green |
| AC10 | Actor cut and cleaned; forbidden names not stored; state valid | 3 (T30 to T32) | - | - | - | - | green |
| NFR | Atomic replace (T33), no network (T34), performance (T35) | 3 | - | - | - | - | green |

---

## The numbered tests

**Schema tests (the schema read live, validated with the repository's own schema validator `src/enforcement/schema-validator.js`):**
- T1 (AC1): a story under `features[].stories[]` with a well-formed `gateChecks` is valid.
- T2 (AC1): the same under `features[].epics[].stories[]`.
- T3 (AC1): a check result `passed` is rejected.
- T4 (AC1): an unknown property on a gate entry, on a check, and on `ruleFile` are each rejected.
- T5 (AC1): `node scripts/check-pipeline-state-integrity.js` run on a temporary copy of a valid state with the record exits 0.

**Recording tests (real `gateAdvance`; the table's gates `discovery-approved`, `definition-complete`, `test-plan-complete`, `dor-signed-off`, `branch-complete`, `definition-of-done` each get one case where the artefact passes):**
- T6 (AC2): after a passing `definition-complete`, `story.gateChecks['definition-complete'].checks` equals the names and results of `validate()` for the same artefact, in order.
- T7 (AC2): `ranAt` is an ISO 8601 date-time within the test's clock window, `ruleVersion` is 12 hex characters, `actor` equals `os.userInfo().username`.
- T8 (AC2): for the three threshold gates `ruleFile` is present with `source` `working-copy` and `hash` `none` with no file, and the printed hash with a file (the file is the raised-threshold sample used by gac-s10c1b); for the other gates `ruleFile` is absent.
- T9 (AC2): every other field of the state file equals the state `advance` alone produces for the same call on a copy.
- T10 (AC3): an artefact for which the validator reports a check as not applicable records it as `not-run`, never `pass`.
- T11 (AC4): a failing artefact: exit code, stdout and stderr equal the values of the same call before the change (the test computes them with `validate()` and the existing `gateAdvance` messages, and compares with fixed expected strings taken from the passing cases of gac-s10c1b); the state file bytes are unchanged.
- T12 (AC4): an order refusal (`SEQUENCING FAIL`): nothing recorded, state unchanged.
- T13 (AC4): a field refusal (`FIELD FAIL`): the same.
- T14 (AC4): a malformed working copy rule file at a threshold gate: the same.
- T15 (AC4): an unknown story: exit code non-zero, nothing recorded.
- T16 (AC5): for a passing artefact the recorded list equals `validate()`'s per-check list (names and results).
- T17 (AC5): `ruleVersion` equals `ruleVersionOf` of `src/enforcement/cli-outer-loop.js` as exported by the web module `gate-check-results.js`.
- T18 (AC5): the same equality holds when the validator file is read through a CRLF copy (the version ignores line endings).
- T19 (AC6): run `definition-complete` twice: one entry, with the second run's time.
- T20 (AC6): a second gate's entry and another story's `gateChecks` are unchanged after a run of the first gate.
- T21 (AC6): `feature.updatedAt` and every other story field are unchanged by the recording (the part `advance` itself changes is excluded by comparing to T9's expected state).
- T22 (AC7): the rename of the temporary file is made to fail (a double of `fs.renameSync` for the second write only, restored in a `finally`): exit code equals the advance's, the advance's own change is in the file, and stderr ends with `Check results were not recorded: the state file could not be written.`; the temporary file is removed.
- T23 (AC7): the state file is replaced by text that is not JSON between the advance and the record (a double of the read for the second read only): the line ends `the state file could not be read.`; exit code unchanged.
- T24 (AC7): in both cases the standard output is unchanged.
- T25 (AC8): `advance` with ordinary fields records nothing.
- T26 (AC8): `bin/skills validate` on a passing artefact (run in process as gac-s10c1b does) records nothing and the state file is unchanged.

**Claims tests:**
- T27 (AC9): the Limits item in `routes/gates.js` and the note in `governance/check-list.json` both name `gateChecks` and say a pass records the checks.
- T28 (AC9): the sentence `gate-advance writes only the fields of the gate named, plus stage, health, blocker and date` no longer appears in `routes/gates.js`; the quoting test of gac-s2 now matches the new sentence (the edited file passes alone).
- T29 (AC9): `node scripts/check-gate-list.js` exits 0 and every cited line in the check list still resolves.

**Safety tests:**
- T30 (AC10): an actor of 300 characters containing a tab and `<b>` is stored cut to 100, without the control character, and the state validates.
- T31 (AC10): story id `__proto__` and `constructor` are refused (no change to `Object.prototype`, an exit code from the advance's own guard).
- T32 (AC10): `Object.prototype.polluted` is undefined after every case.
- T33 (NFR): the write is a temporary file followed by a rename (source text check plus T22's behaviour).
- T34 (NFR): no `http`, `https` or `fetch` call is made (the test replaces `global.fetch` with a throwing double and the run passes).
- T35 (NFR): the whole new file runs in under 30 seconds (the builder measures the file; the plan lists it as a number to record in the pull request).

Test count: 35 numbered tests in one file. Tests expected to pass before any edit (regression guards): T11 to T15 (unchanged behaviour), T25 and T26. The rest fail first.
