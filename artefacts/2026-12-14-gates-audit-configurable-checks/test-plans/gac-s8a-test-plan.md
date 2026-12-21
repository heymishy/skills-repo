## Test Plan: Re-run the evaluations with a stand-in model and keep every result

**Story reference:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8a.md
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Test plan author:** Claude Code (AI assistant)
**Date:** 2026-12-21

Tests are specifications written before the code; each is expected to fail until the story is built. Proposed names: `src/enforcement/eval-store.js`, `src/enforcement/eval-refresh.js`, `governance/eval-refresh-config.json`, `governance/eval-results.jsonl`, `scripts/check-eval-results.js`; tests in `tests/check-gac-s8a-eval-refresh.js` (plain Node, `assert`, like `tests/check-gac-s7-eval-coverage.js`). Run with `NODE_PATH` set to the repository's `node_modules`. No test calls a model, uses a key or makes a network request; the runner is a made-up object. Every test works in a temporary folder (`os.tmpdir()`) that holds a small made-up repository root (a check list, a mapping, two skill folders with `SKILL.md`, `EVAL.md` and corpus files); the engine takes the root as a parameter. The file must finish in under 10 seconds alone.

---

## AC Coverage

| AC | Description | Unit | Integration | E2E | Manual | Gap type | Risk |
|----|-------------|------|-------------|-----|--------|----------|------|
| AC1 | One result per check, rates from the stand-in's scores, and run lines | T1, T2, T3 | T20 | — | — | — | 🟢 |
| AC2 | Stops before any run on a missing setting or price; writes nothing | T4, T5 | — | — | — | — | 🟢 |
| AC3 | Resume runs only the missing runs; no duplicates | T6, T7 | — | — | — | — | 🟢 |
| AC4 | Summary with total cost, elapsed time, not-run list; `refresh` line | T8 | — | — | — | — | 🟢 |
| AC5 | Estimate without runner, key or writes | T9 | T21 | — | — | — | 🟢 |
| AC6 | Only covered rubric checks run; others named with reasons; partial cases | T10, T11 | T20 | — | — | — | 🟢 |
| AC7 | Store check: valid lines, earlier lines unchanged | T12, T13, T14 | T22 | — | — | — | 🟢 |
| AC8 | Fingerprints from disk; CRLF-insensitive | T15, T16 | — | — | — | — | 🟢 |
| AC9 | Outputs saved, hashed, paths guarded, no key anywhere | T17, T18 | — | — | — | — | 🟢 |
| AC10 | Unwired runner throws | T19 | — | — | — | — | 🟢 |

---

## Coverage gaps

None: every criterion has an automated test and none depends on browser layout. The real model call is gac-s8b and gac-s8c.

---

## Test Data Strategy

**Source:** Synthetic, built by each test in a temporary folder, plus one read-only use of this repository's real `governance/` files for the integration tests.
**PCI/sensitivity in scope:** No
**Availability:** Available now
**Owner:** Self-contained

The stand-in runner `makeRunner(table)` answers each `(skill, caseId, trial)` from a table of planted scores, for example for check `rubric:alpha:D1` with two must-fail cases scored 0.2 and 0.8 and one pass case scored 0.9 at `passMark` 0.7: detection 1 of 2 (0.5), false alarms 0 of 1 (0). Planted usage gives round token counts (for example 1,000 input and 500 output at a price of $3 and $15 per million) so the expected cost is computed by hand in the test.

---

## Unit Tests

### T1 one result line per covered rubric check, with every required field
- **Verifies:** AC1
- **Precondition:** Mapping with two covered rubric checks (one skill), one covered category check, one uncovered check; stand-in with planted scores
- **Action:** Run a refresh
- **Expected result:** Exactly two `result` lines, each with model, date, passMark, casesMapped, casesRun, runs, mustFailRuns, detected, detectionRate, passRuns, falseAlarms, falseAlarmRate, notScored, inputTokens, outputTokens, costUsd, casesHash, ruleHash
- **Edge case:** No

### T2 the rates come from the planted scores
- **Verifies:** AC1
- **Precondition:** Planted scores as in the strategy, 3 trials each with a score pattern that differs by trial
- **Action:** Run
- **Expected result:** detectionRate and falseAlarmRate equal the hand-worked fractions; changing one planted score changes the rate (a second run proves it); a score exactly equal to the pass mark is not a detection
- **Edge case:** Yes

### T3 a run line per run, with its tokens and cost from the price table
- **Verifies:** AC1
- **Action:** Run
- **Expected result:** One `run` line per (case, trial); cost equals tokens times the configured price, not any figure the runner supplies (a runner that returns a `costUsd` of 999 is ignored); the checks' costs add up to the runs' cost within 0.000001
- **Edge case:** Yes

### T4 a failing preflight stops everything
- **Verifies:** AC2
- **Precondition:** Runner whose `preflight()` throws `SETTING_X is not set`
- **Action:** Start a refresh
- **Expected result:** Throws with that message surfaced; the runner's `run` was never called; the store file is unchanged and no output folder exists
- **Edge case:** No

### T5 a model with no price stops everything and names the model
- **Verifies:** AC2
- **Precondition:** Configuration whose skill model has no price entry
- **Action:** Start a refresh
- **Expected result:** Stops before any run naming the model; nothing written
- **Edge case:** No

### T6 resume skips kept runs
- **Verifies:** AC3
- **Precondition:** Runner that throws on its 4th call; first call of the engine fails
- **Action:** Start again with the same refresh id and a runner that works
- **Expected result:** The 3 kept runs are not called again (call log), the remaining runs are, and the final store has each (case, trial) once
- **Edge case:** No

### T7 results appear only for finished skills and nothing is duplicated
- **Verifies:** AC3
- **Precondition:** Two skills; failure in the second
- **Action:** Run, fail, resume, resume again after completion
- **Expected result:** After the failure the first skill has its results and the second has none; after the resume both; a further resume appends nothing; a trailing partial line in the file is ignored and the next append starts on a new line
- **Edge case:** Yes

### T8 the summary and the refresh line
- **Verifies:** AC4
- **Precondition:** Injected clock
- **Action:** Run to completion
- **Expected result:** The summary text states the total cost and the elapsed time (from the clock), the number of checks with a result and each not-run check with its reason; the last appended line is a `refresh` line with the same figures
- **Edge case:** No

### T9 the estimate calls nothing and writes nothing
- **Verifies:** AC5
- **Action:** Call `estimateRefresh` with a runner whose every function throws except `classify`
- **Expected result:** Prints runs, input tokens, output tokens and cost, labelled `estimate`, with the price date; the runner's `run` and `preflight` were not called; no file changed; the figure equals the hand-worked one (characters divided by 4, the assumed output tokens, the prices)
- **Edge case:** No

### T10 only covered rubric checks run, and every other check is named
- **Verifies:** AC6
- **Precondition:** Mapping with covered rubric, covered category, covered hard block, uncovered rubric
- **Action:** Run
- **Expected result:** Results exist only for the covered rubric checks; the summary names the others as not run with different reasons (`uncovered`, `not a judge dimension`); no result line exists for them
- **Edge case:** Yes

### T11 unrunnable cases and partial runs
- **Verifies:** AC6
- **Precondition:** Runner whose `classify` refuses one of three cases of a check; another check with all cases refused
- **Action:** Run
- **Expected result:** The first check has casesMapped 3, casesRun 2; the second is not run (named with the runner's reason) and has no result
- **Edge case:** Yes

### T12 a valid store passes the check script
- **Verifies:** AC7
- **Action:** Run `scripts/check-eval-results.js` against a store the engine wrote
- **Expected result:** Exit 0
- **Edge case:** No

### T13 invalid lines and missing fields fail, naming the line
- **Verifies:** AC7
- **Precondition:** Stores with: bad JSON on line 3, an unknown kind on line 2, a result without `casesHash`
- **Action:** Run the check
- **Expected result:** Exit 1 naming the line number and the problem each time
- **Edge case:** Yes

### T14 an earlier line changed, removed or reordered fails
- **Verifies:** AC7
- **Precondition:** A baseline text and a new text (the pure function `isAppendOnly(oldText, newText)`)
- **Action:** Edit one earlier character; remove a line; swap two lines; add a line; CRLF in one and LF in the other with the same content
- **Expected result:** The first three fail naming the first differing line; the add passes; the CRLF difference alone passes
- **Edge case:** Yes

### T15 fingerprints change with the files
- **Verifies:** AC8
- **Action:** Compute `casesHash` and `ruleHash`; edit one cited case; edit the skill's `EVAL.md`
- **Expected result:** The edited case changes only the hash of the checks that cite it; the rubric edit changes the `ruleHash` of that skill's checks only; an unedited second skill is unchanged
- **Edge case:** No

### T16 line endings do not change a fingerprint
- **Verifies:** AC8
- **Action:** Hash a file, rewrite it with CRLF, hash again
- **Expected result:** Equal
- **Edge case:** Yes

### T17 outputs are saved and hashed; unsafe names are refused
- **Verifies:** AC9
- **Action:** Run; then try refresh ids and skill names `../x`, `a/b`, an absolute path, an empty string, and one with a null byte
- **Expected result:** Each output file exists under `workspace/experiments/eval-refresh-<id>/<skill>/` with the SHA-256 on its run line matching the file; every unsafe name is refused before anything is written (no file, no line)
- **Edge case:** Yes

### T18 no key anywhere
- **Verifies:** AC9
- **Precondition:** Runner that puts a made-up key string in its error text and in no output
- **Action:** Run and fail; resume
- **Expected result:** The made-up string is in no store line, no output file, and the engine's thrown message is passed on without being written to the store; the engine does not read `process.env` (the test replaces `process.env` with a proxy that records reads and finds none by the engine)
- **Edge case:** Yes

### T19 an unwired runner throws
- **Verifies:** AC10
- **Action:** Call the engine with no `setEvalRunner` call
- **Expected result:** Throws `Adapter not wired: evalRunner`; nothing written
- **Edge case:** No

## Integration Tests

### T20 the real mapping is classified as the story states
- **Verifies:** AC1, AC6
- **Precondition:** This repository's real `governance/check-list.json` and `eval-coverage.json`; a runner whose `classify` says runnable for every case and whose other functions throw
- **Action:** Build the plan (no run)
- **Expected result:** 23 covered rubric checks are planned, 7 covered non-rubric checks and 48 uncovered checks are listed as not run with reasons, none is in both lists; the counts are computed from the files, not constants (they move when gac-s7's mapping moves, and the test asserts the sum 78)
- **Edge case:** No

### T21 the estimate on the real mapping
- **Verifies:** AC5
- **Action:** `estimateRefresh` on the real files and the real configuration
- **Expected result:** A finite positive cost; every model in the configuration has a price; every skill with a covered rubric check has a configured model; completes in under 5 seconds
- **Edge case:** No

### T22 the committed store passes
- **Verifies:** AC7
- **Action:** Run `scripts/check-eval-results.js` on this repository (an empty store at first)
- **Expected result:** Exit 0
- **Edge case:** No

## NFR Tests

### N1 performance: the file finishes in under 10 seconds alone
- **NFR addressed:** Performance
- **Measurement method:** Time the file
- **Pass threshold:** Under 10 seconds
- **Tool:** Node

### N2 security: no network, no key
- **NFR addressed:** Security
- **Measurement method:** `https.request`, `http.request` and `net.connect` replaced by functions that throw for the whole file
- **Pass threshold:** Zero calls
- **Tool:** Node

### N3 hygiene: the engine is not in the web process
- **NFR addressed:** Security (product constraint 12)
- **Measurement method:** Search `src/web-ui/` for requires of `eval-refresh` and of the runner modules; search the engine for requires of `src/web-ui`
- **Pass threshold:** None found (`eval-store` is allowed in `src/web-ui/`)
- **Tool:** Node

---

## Out of Scope for This Test Plan

- The real model call, the command and the key (gac-s8b); the first real run (gac-s8c); any web test.
- Whether the rates are meaningful: they are the judge's own score and are labelled so (gac-s9a).

---

## Test Gaps and Risks

| Gap | Reason | Mitigation |
|-----|--------|------------|
| The judge score, not a person's, decides detection | The comparison with people is gac-s9b | Labelled everywhere it is shown; the owner decides how far to trust it |
| Hashes are coarse: any edit to a skill's `EVAL.md` marks all that skill's results old | Deliberate | Stated in the story; the cost is an earlier refresh, not a wrong figure |
| The price table may be stale | Copied from the sweep, verified 2026-05-12 | gac-s8c checks it before approving |
