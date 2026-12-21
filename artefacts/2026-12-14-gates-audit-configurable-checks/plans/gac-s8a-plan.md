# Implementation plan: gac-s8a the evaluation refresh engine and its results store

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8a-test-plan.md
**Contract:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s8a-dor-contract.md (six files: two modules, one configuration, one empty store, one script, one test file)

## Tasks

1. Red first: write tests/check-gac-s8a-eval-refresh.js (T1 to T22 and N1 to N3), commit it failing, and record the failing counts below before any source file exists.
2. Task: `src/enforcement/eval-store.js` (read only). Parse and validate store lines, the two fingerprints (CRLF turned into LF before hashing), the latest result per check, the currency rule, and the pure `isAppendOnly(oldText, newText)`.
3. Task: `governance/eval-refresh-config.json` (hand-entered, no secret: pass mark 0.7, 3 trials, judge model, model per skill, prices copied from the sweep script, assumed output tokens) and the empty `governance/eval-results.jsonl`.
4. Task: `src/enforcement/eval-refresh.js`, the handler and the injectable setter only. `setEvalRunner(runner)`; the default stub functions throw `Adapter not wired: evalRunner. Call setEvalRunner() with a real implementation before use.` (D37 rule 1). Plan, estimate, refresh with resume, cost, path guard, appends. The engine never reads `process.env`.
5. Task: `scripts/check-eval-results.js` (store validation and the earlier-lines-unchanged comparison against a base ref, default `origin/master`).
6. Wiring task (D37 rule 2 and 3, named separately): the production wiring of the real runner is NOT done here. It is the first task of gac-s8b (`scripts/refresh-evaluations.js` calls `setEvalRunner` with the real model runner, and gac-s8b AC6 asserts the wired behaviour). In this story the only wiring is the made-up runner built inside the tests. Nothing under `src/web-ui/` or `server.js` is touched.
7. Run the new file and the neighbour tests; no full suite.

## Design decisions made while planning (no contract conflict)

- A run is the unit shared by checks: one run per (skill, case file, trial) for the cases cited by the planned checks of that skill; a case may be must-fail for one check and pass for another.
- A check is planned only when it is covered, a rubric dimension, and has at least one runnable must-fail case; every one of the model-judged checks of the check list is either planned or named in the not-run list, so the two lists add up to the check list.
- Results of a skill are appended once all runs of that skill (its runnable cases times trials) are on record, in sorted skill order. The `refresh` line is appended last, once. A repeat call for a finished refresh appends nothing.
- A check's tokens and cost are the runs' tokens and cost split equally between the planned checks of the skill that cite the run's case.
- Estimate: per run, characters of `SKILL.md`, the case file and `EVAL.md` divided by 4 and rounded up, counted for the candidate call and for the judge call; output tokens are the two assumed figures; cost from the price table.
- The check script reads the base copy with `git show <ref>:governance/eval-results.jsonl` (default `origin/master`); a base ref that cannot be resolved, or a file absent from the base, is reported and does not fail.
- Not added to CI or `package.json` (outside the contract); the owner may wire the script into the test chain later.

## Red record

First run of tests/check-gac-s8a-eval-refresh.js before any source file existed (committed as the red commit): 24 tests in the file (T1 to T22, N3, and one combined N1 and N2 check), 1 passed (the network and timing check, which holds vacuously) and 23 failed because the modules and script did not exist.

## Green record

tests/check-gac-s8a-eval-refresh.js: 24 passed, 0 failed, about 5 seconds alone. Neighbours run: check-gac-s1-check-list (56 passed), check-gate-list (OK), check-eval-coverage (OK), check-gac-s7-eval-coverage (37 passed), check-ils-s1-inner-loop-record (114 passed), check-p4-enf-second-line, check-gac-s2-gates-view (50 passed). On the real mapping the plan has 23 runnable checks and 55 named not run (78 model-judged); the estimate is 102 runs and about $9.55 at the configured prices, labelled an estimate.
