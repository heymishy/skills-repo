# Definition of Done: Re-run the evaluations with a stand-in model and keep every result (gac-s8a)

**PR:** https://github.com/heymishy/skills-repo/pull/1227 | **Merged:** 2026-12-21T23:17:30Z (UTC; merge commit 6f0198f32)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s8a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s8a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s8a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change adds the evaluation refresh engine (`src/enforcement/eval-refresh.js`), a read-only store reader (`src/enforcement/eval-store.js`), the configuration `governance/eval-refresh-config.json`, an empty append-only store `governance/eval-results.jsonl` and the check script `scripts/check-eval-results.js`. It is tested only with a stand-in runner: no real model call, network connection or key is used. The runner is an injectable adapter whose default stub throws `Adapter not wired: evalRunner`; its production wiring is the later story gac-s8b, and the owner's own one-time real run is the separate story gac-s8c, which is not built.

The deviations are: (1) the story's performance requirement is "under 10 seconds alone", but the test's wall-clock assertion was relaxed to 60 seconds in the PR after it failed at 17 seconds under full-suite load; (2) the test file grew from the plan's tests to 34 after the independent review; (3) the judge model and the prices are the builder's choices, not named in the story; (4) the check script is deliberately not in CI; (5) the verification script and the real run have not been done.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s8a-eval-refresh.js` (34 assertions on master after the merge, run for this record: 34 passed, 0 failed, 8135 ms in that run on a machine under other load). The test plan numbers T1 to T22 and N1 to N3 (NFR, Non-Functional Requirement tests); tests R1 to R10 were added by the independent reviewer. The test plan lists 25 items and the builder's file held 24 tests (red first: 1 passed, 23 failed); how the plan's items map to those 24 is not itemised in the artefacts (N1 and N2 appear to share one test, as the file's own closing line suggests).

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: one `result` line per covered rubric check with model, date, pass mark, rates worked out from the stand-in's planted scores, run count, tokens and cost, and one `run` line per run. Passes (T1, T2, T3, T20); mutations M6, M7, M38, M42 to M47 killed. | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a failing preflight, or a model with no price, stops before any run, appends nothing, writes no output and names what is missing. Passes (T4, T5, with R7 and R10 for the preflight order and the unpriced judge model). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: resuming with the same refresh id does not re-run kept runs, appends results only for skills whose runs are all on record, and duplicates no line. Passes (T6, T7); mutations M8 to M10 killed. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: the summary states total cost, elapsed time, checks with a result and every check not run with its reason, and a `refresh` line with the same figures is the last line appended. Passes (T8, with R8 for the default refresh id). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: the estimate prints runs, input and output tokens and cost labelled an estimate, calls no runner function other than `classify`, needs no key and appends nothing. Passes (T9, T21). On the real mapping the PR body records 102 runs, about 2.46M input and 0.49M output tokens, about 9.55 dollars. | `integration-real-code` | The estimate uses assumed output-token figures of 4000 and 800 per run and a haiku model assumed for implementation-plan and definition-of-done (owner answer in the DoR); it is an estimate, not a measured cost |
| AC6 | ✅ | Criterion: only covered rubric checks are run; uncovered checks and covered checks without a judge score key are named as not run with a reason and never given a result; a check with no runnable must-fail case is not run; partial runs record `casesRun` below `casesMapped`. Passes (T10, T11, T20, with R6 for the two reasons). On the real mapping, 23 rubric checks are planned and 55 are named not run (78 in all, matching the check list). | `integration-real-code` | None |
| AC7 | ✅ | Criterion: the store check passes only for valid lines of known kinds with required fields and earlier committed lines unchanged and in order; the engine never rewrites or deletes a line. Passes (T12, T13, T14, T22, with R3 and R4, the latter running the check script against a real temporary git repository including CRLF). | `integration-real-code` | `scripts/check-eval-results.js` is not added to CI or `package.json`, because the contract lists six files and none is a CI file; it is run by hand or by the owner |
| AC8 | ✅ | Criterion: `casesHash` and `ruleHash` are computed from the files on disk, change when a cited case file or the skill's rubric file changes, and ignore line-ending changes. Passes (T15, T16, with R2 for order independence and the path in `casesHash`). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: each run's output is saved under the refresh folder with its path and hash on the run line; an unsafe refresh id or skill name is refused with no file and no line; no key value appears in the store or files. Passes (T17, T18, with the `process.env` proxy proving the engine reads no environment variable). | `integration-real-code` | None |
| AC10 | ✅ | Criterion: with no runner wired the engine throws `Adapter not wired: evalRunner` and writes nothing. Passes (T19; mutation M1, all three stubs returning, killed). | `integration-real-code` | None |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Performance requirement relaxed in the test.** The story's performance requirement (NFR, Non-Functional Requirement) is that the test file finishes in under 10 seconds alone. In a full-suite run in a disposable clone the file took 17 seconds under load and failed its own 10-second assertion. The PR changed the assertion to 60 seconds, so it now only catches a hang (the test runner kills a file at 120 seconds); the closing line still prints the real time. Alone, the file takes about 5 to 10 seconds (5.9 s in the review, 8.1 s in the run for this record under other load). The requirement as the story states it is therefore no longer enforced by an assertion; it rests on the printed time.
2. **Choices the story left open:** `judgeModel` is `claude-sonnet-4-6` (equal to the existing sweep script's judge, not named in the story or the owner's answers; the owner may wish to confirm it); the prices ($3 and $15, and $1 and $5, per million tokens) are copied from `scripts/run-model-sweep.js`, verified 2026-05-12, and are the only price figures in the repository. gac-s8c already requires a person to re-verify them before the real run.
3. **The check script is not in CI or `package.json`** (contract exclusion, see AC7).
4. **A partial trailing line** is skipped when reading, but the engine adds a newline before the next append, which leaves the damaged line mid-file where `check-eval-results.js` reports it; clearing it needs a deliberate rewrite by pull request (product constraint 5). The story allows this (finding L3).
5. **Files touched** match the contract: the plan, the two source modules, the configuration, the empty store, the check script and the new test file. No `package.json`, CI file, rubric, mapping or sweep script is touched, and no module under `src/web-ui/` requires the engine.

## Test Plan Coverage

**Tests from plan implemented:** 25 plan items (T1 to T22, N1 to N3); 24 built by the builder, 10 added by the reviewer, 34 in total.
**Tests passing:** 34 / 34 on master after the merge (run for this record).

**Red-first:** 1 passed, 23 failed before the build (the one pass holds with nothing built), from the PR body.
**Independent review:** PASS WITH FINDINGS, no high or medium finding (`review/gac-s8a-implementation-review.md`), by a different agent from the builder; it is an AI review and not the owner's sign-off. Four low findings: L1 fixed by 10 added tests (R1 to R10); L2 (judge model to confirm), L3 (partial line mid-file) and L4 (prices seven months old) accepted and still open for the owner or gac-s8c.
**Mutations:** about 62 (the review counts 62 that ran); 14 survived the builder's tests and are killed by the 10 added tests; three equivalent mutants remain (M2, M51, M71).
**Linux check:** WSL, node 20, on the branch merged with current master: gac-s8a 34, coverage mapping test 37, check list 56, gate list OK (from the PR body).
**CI:** `gh pr checks 1227` shows nine checks, all passed: Core browser tests, Cross-tenant isolation spec, Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate. The check script itself is not among them, by contract.
**Full suite in a disposable clone** (with gac-s18a, gac-s18b and gac-s5a merged with master): 967 files, 6 failed. One was this story's performance test at 17 seconds (fixed in the PR, see Scope Deviation 1). The other five are load-related: `check-pcr-s1-test-runner`, `check-p3.5-validate-trace` and `check-rb-s3-harness-agnostic-instructions` (known), `check-coha-s5-error-capture` (89 passed alone) and `check-spc5-capture-completeness-script` (9 passed alone).

**Not run:** the manual verification script `verification-scripts/gac-s8a-verification.md` was not run by a person (its Verified by and Context fields are blank; the DoR recorded that the owner had not yet read it). No real model call was made and none was possible here; the real endpoint's behaviour and the real figures are unproved until gac-s8b is built and the owner runs gac-s8c. The full `npm test` was not run in a worktree, by the repository's rule.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: test file under 10 seconds alone; estimate on the real mapping under 5 seconds | ⚠️ | The file takes about 5 to 10 seconds alone but its assertion is now 60 seconds (Scope Deviation 1); the estimate on the real mapping is asserted by T21. |
| Security: no key read, logged or stored; paths from names checked; store holds scores and counts only | ✅ | T17, T18 (environment proxy, made-up key in an error text found nowhere), N2 (network functions replaced by ones that throw; zero calls). |
| Hygiene: the engine is not in the web process | ✅ | N3 and mutation M35 killed. |
| Accessibility | n/a | No screen. |
| Audit: every run and result kept append-only with date, model, judge model and fingerprints | ✅ | AC1, AC7, AC8 tests; mutations M11 to M13 killed. |

## Metric Signals

No metric signal is recorded for this story. Metric 1 (checks shown with a current evaluation) cannot move until real results exist, which needs gac-s8b and the owner's run in gac-s8c; Meta Metric 2 (the cost of a full refresh) has only the estimate above, about 9.55 dollars on assumed figures.

## Follow-ups

- gac-s8b (wire the real runner) and gac-s8c (the owner's one-time real run, with a person re-verifying the prices first) are not built.
- The owner may wish to confirm the judge model `claude-sonnet-4-6`.
- The verification script has not been run by a person.
