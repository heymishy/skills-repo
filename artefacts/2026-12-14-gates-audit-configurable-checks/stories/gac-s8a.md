## Story: Re-run the evaluations with a stand-in model and keep every result (the refresh engine and its results store)

**Story ID:** gac-s8a
**Epic reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/epics/e3-current-evidence.md`
**Discovery reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/discovery.md`
**Benefit-metric reference:** `artefacts/2026-12-14-gates-audit-configurable-checks/benefit-metric.md`

## User Story

As a **platform owner**,
I want to **refresh the evaluations of the AI-judged checks through one engine that keeps every run and every result, with its date, cost and fingerprints, and shows me what a refresh would cost before it spends anything**,
So that **the gates view can show current evidence, and I know what a refresh costs before I approve one**.

## Benefit Linkage

**Metric moved:** Metric 1 (checks shown with a current evaluation); Meta Metric 2 (the cost of a full refresh)
**How:** It is the part of the refresh that decides what is run, keeps what was run, and works out what it cost. The real model call is the next story (gac-s8b); this story is finished and tested with a stand-in model only, so building it spends nothing.

## Architecture Constraints

- **Re-read against what is built (2026-12-21).** gac-s7 is merged: `governance/eval-coverage.json` maps 78 model-judged checks, of which 30 are covered and 48 uncovered, and `src/enforcement/eval-coverage.js` verifies it. Of the 30 covered checks, 23 are rubric dimensions (`rubric:<skill>:<key>`, for example `rubric:definition:D1`), which a judge prompt scores with one number per dimension; the other 7 (four review categories, two definition of ready hard blocks, one warning) have no judge score key and are never given a result by this story (AC6). The older story gac-s8 was written before any of this existed and is superseded by this story, gac-s8b and gac-s8c.
- **Only what the stand-in can do.** The engine never calls a model. It calls one injectable adapter, the evaluation runner (CLAUDE.md D37, the injectable adapter rule): `setEvalRunner(runner)`. The default stub THROWS `Adapter not wired: evalRunner. Call setEvalRunner() with a real implementation before use.` The production wiring is a separate task in the plan and is built in gac-s8b; the tests here wire a made-up runner and assert what the engine does with its answers. The runner has three functions: `preflight()` (throws a message naming the missing setting, or returns), `classify({ skill, caseFile })` (returns `{ runnable: true }` or `{ runnable: false, reason }`) and `run({ skill, caseId, caseFile, model, judgeModel, trial })` (returns `{ output, scores, judgePass, usage }`, where `scores` is an object from dimension key to a number from 0 to 1 or null, `judgePass` is true, false or null, and `usage` is a list of `{ model, inputTokens, outputTokens }`, one per model call).
- **Configuration `governance/eval-refresh-config.json` (new, hand-entered, tracked, never a secret).** `schemaVersion`, `passMark` (0.7: the "0.7 minimum" that the rubrics' own anchor lines use as the floor; a dimension score below it counts as the check failing the input), `trials` (3, as the existing sweep), `judgeModel`, `models` (the model each skill is run on, by skill name), `prices` (per model: `inputPerM`, `outputPerM`, `verified` date), `assumedOutputTokens` and `assumedJudgeOutputTokens` (for the estimate). The prices copy `PRICING` in `scripts/run-model-sweep.js`, verified 2026-05-12 there; a person re-verifies them before the first real run (gac-s8c). A model with no price stops the refresh before any run (AC2).
- **Results store `governance/eval-results.jsonl` (new, tracked, append-only).** Product constraint 5 (instruction sets and governance records are versioned and append-only; a deliberate rewrite needs a pull request). One JSON object per line, LF line endings, three kinds. `run`: `refreshId`, `skill`, `caseId`, `caseFile`, `model`, `judgeModel`, `trial`, `date`, `outputFile`, `outputHash`, `scores`, `judgePass`, `usage`, `inputTokens`, `outputTokens`, `costUsd`. `result` (one per check per refresh): `refreshId`, `check`, `skill`, `key`, `model`, `judgeModel`, `date`, `passMark`, `casesMapped`, `casesRun`, `runs`, `mustFailRuns`, `detected`, `detectionRate`, `passRuns`, `falseAlarms`, `falseAlarmRate`, `notScored`, `inputTokens`, `outputTokens`, `costUsd`, `casesHash`, `ruleHash`. `refresh` (one per refresh, appended last): `refreshId`, `startedAt`, `finishedAt`, `elapsedMs`, `totalCostUsd`, `notRun` (a list of `{ check, reason }`). A result is added only when all the runnable runs of its skill and model are on record, so a failure part way leaves only whole run lines and whole results. If the file does not end in a line feed (a write that stopped part way) the next append first adds one; a trailing partial line is ignored when reading.
- **What the numbers mean.** A run is the judge scoring one model output for one case and one trial. For a check, its must-fail cases are those marked `must-fail` in `eval-coverage.json` and its pass cases those marked `pass`. `detectionRate` is `detected / mustFailRuns`, where a must-fail run is detected when its score for the check's key is below `passMark`; `falseAlarmRate` is `falseAlarms / passRuns`, where a pass run is a false alarm when its score is below `passMark`; a run whose judge gave no score for the key counts as `notScored` and is in neither. A rate with no runs behind it is `null`, never 0. This is the judge's own score and is labelled so wherever it is shown (gac-s9a): it does not prove the judge right (gac-s9b is where people check it).
- **Fingerprints (in `eval-store.js`).** `casesHash` is the SHA-256 of the cited case files of the check (sorted by path, each as path, a newline, then its content with CRLF turned into LF); `ruleHash` is the SHA-256 of the skill's `skills/<skill>/EVAL.md` the same way. Any edit to a case or to the skill's rubric file therefore changes the hash of every check that depends on it, which is coarse on purpose. Both are recorded on each result so that gac-s9a can say a result is old when they differ.
- **Cost.** Cost is worked out by the engine from `usage` and the `prices` table, never taken from the runner. A run's cost is split equally between the checks that cite its case, so the checks' costs add up to the runs' cost to within one millionth of a dollar (tested). The summary's total is the sum of the run lines of the refresh.
- **Estimate.** `estimateRefresh` works out, without any runner call, how many runs a refresh would make (runnable must-fail and pass cases times trials, one candidate call and one judge call each), the input tokens (characters of the skill's `SKILL.md`, the case file and the `EVAL.md` divided by 4), the output tokens (from the two assumed figures) and the cost from the price table, and labels the figure an estimate. It needs no key.
- **Output files.** Each run's model output is written to `workspace/experiments/eval-refresh-<refreshId>/<skill>/<caseId>-trial<n>.md` (the folder the existing sweeps use, already shipped in the image) and its SHA-256 is on the run line. The `refreshId` has the form `refresh-YYYYMMDDTHHMMSSZ` and every path segment is checked against a safe pattern, and the resolved path is checked to stay inside the repository root, before anything is written (the path guard of CLAUDE.md).
- **Keys.** The engine and the store never see a key: the runner owns its credential (gac-s8b). Nothing in the store, the output files or a message names a key value. The engine does not read the environment.
- **The web process.** Nothing under `src/web-ui/` requires the engine `eval-refresh.js` (it may require the read-only `eval-store.js`), and neither requires anything from `src/web-ui/` (product constraint 12; tested in gac-s8b).
- **New modules.** `src/enforcement/eval-store.js` (read-only: parse the store, the latest result per check, the two fingerprints, and the one rule for whether a result is current; no write, no network, so the web process may require it, gac-s9a) and `src/enforcement/eval-refresh.js` (the engine: runs, appends, estimate; rules live in `src/enforcement/`, ADR-013), `governance/eval-refresh-config.json`, `governance/eval-results.jsonl` (starts empty), `scripts/check-eval-results.js` (validates the store and that an earlier line was never changed or removed). `governance/` is in the deployed image, so the gates view can read the store (gac-s9a).

## Dependencies

- **Upstream:** gac-s7 (merged)
- **Downstream:** gac-s8b, gac-s9a, gac-s9b, gac-s13

## Acceptance Criteria

**AC1:** Given the covered rubric checks and a stand-in runner that answers a different score for each case, When a refresh is run, Then for each check one result line is appended carrying model, date, pass mark, detection rate, false alarm rate, run count, tokens and cost, with each rate worked out from the stand-in's scores (a rate that is wrong for one planted score fails the test), and one run line per run.

**AC2:** Given a runner whose preflight throws a message naming a missing setting, or a model with no price in the configuration, When a refresh is started, Then it stops before any run, appends nothing, writes no output file, and says what is missing (the setting, or the model with no price).

**AC3:** Given a runner that fails on the nth run, When the refresh is started again with the same refresh id, Then the run lines already kept are not run again, only the missing runs are run, results are appended only for the skills whose runs are all on record, and no line is duplicated.

**AC4:** Given a completed refresh, When the summary is printed, Then it states the total cost and the elapsed time, how many checks got a result, and lists every check not run with its reason; and a `refresh` line with the same figures is the last line appended.

**AC5:** Given the same configuration, When the estimate is asked for, Then it prints the number of runs, the input and output tokens and the cost, labelled an estimate, without calling the runner and without a key, and appends nothing.

**AC6:** Given the check list, the mapping and a runner that cannot run some cases, When a refresh is run, Then only covered checks that are rubric dimensions are run; uncovered checks and covered checks with no judge score key are named in the summary as not run with the reason, and are never given a result; a check whose must-fail cases cannot be run is not run (`casesRun` is 0), and a check run on only some of its cases records `casesRun` below `casesMapped`.

**AC7:** Given the store, When it is checked, Then the check passes only if every line is valid JSON of a known kind with its required fields and the earlier committed lines are unchanged and in order (a store with an earlier line edited, removed or reordered fails, naming the line), and a run of the engine never rewrites or deletes a line.

**AC8:** Given a result, When it is read back, Then it records `casesHash` and `ruleHash` computed from the files on disk, and the hashes change when a cited case file or the skill's rubric file changes and are the same when only line endings change.

**AC9:** Given each run, When it is kept, Then its output is saved under the refresh folder, the run line holds the file path and hash, a refresh id or skill name that is not a safe name is refused (no file written, no line appended), and no key value appears anywhere in the store or the files.

**AC10:** Given no runner has been wired, When the engine is asked to refresh, Then it throws `Adapter not wired: evalRunner` and writes nothing.

## Out of Scope

- The real model call, the command, the key check against the environment (gac-s8b).
- The first real refresh and its approval (gac-s8c).
- Running a refresh from the web interface; any web route or screen.
- Setting a cost ceiling (set after the first real run).
- Judging the cases or changing the mapping or any rubric (gac-s7 and product constraint 3).
- Scoring the seven covered checks that are not rubric dimensions, and running the cases of the skills the runner cannot run yet.
- Any retry or back-off on failure (the refresh stops; AC3 is the way back).

## NFRs

- **Performance:** The test file finishes in under 10 seconds alone (stand-in runner, temporary folders); the estimate on the real mapping finishes in under 5 seconds. The refresh time itself is recorded; no target until measured.
- **Security:** No key is read, logged or stored; paths from names are checked; the repository is public, so the store holds scores and counts only, never tenant data.
- **Accessibility:** Not applicable: no screen.
- **Audit:** Every run and every result is kept, append-only, with date, model, judge model and fingerprints.

## Complexity Rating

**Rating:** 2
**Scope stability:** Stable. Ten criteria, one module, three data files, one script, tested with a stand-in.

## Definition of Ready Pre-check

- [ ] ACs are testable without ambiguity
- [ ] Out of scope is declared (not "N/A")
- [ ] Benefit linkage is written (not a technical dependency description)
- [ ] Complexity rated
- [ ] No dependency on an incomplete upstream story
- [ ] NFRs identified (or explicitly "None")
- [ ] Human oversight level confirmed from parent epic
