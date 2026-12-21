# Implementation review: gac-s8a the evaluation refresh engine and its append-only results store (stand-in runner only)

**Branch:** feature/gac-s8a (builder commits 90cfbf891 test and 66a93d4e6 feat; reviewer additions in the commit that carries this record). **Verdict:** PASS WITH FINDINGS. No HIGH or MEDIUM finding. Four LOW findings: one fixed by added tests, three accepted. This review was made by a different agent from the builder but is still an AI review; it is not the owner's sign-off.

## Spec and quality

- Scope matches the DoR contract: the diff against master is exactly the plan, `src/enforcement/eval-store.js`, `src/enforcement/eval-refresh.js`, `governance/eval-refresh-config.json`, `governance/eval-results.jsonl` (empty), `scripts/check-eval-results.js` and `tests/check-gac-s8a-eval-refresh.js`. Nothing else is touched (no `package.json`, no CI file, no rubric, no mapping, no sweep script).
- The runner is an injectable adapter (`setEvalRunner`); the default stub's three functions throw `Adapter not wired: evalRunner. Call setEvalRunner() with a real implementation before use.` (D37 rule 1). The production wiring is not in this story, as the plan states (wiring task 6 belongs to gac-s8b). The engine does not read the environment (T18 proves it with a proxy on `process.env`) and no key is handled anywhere.
- No module under `src/web-ui/` requires the engine, and neither new module requires anything from `src/web-ui/` (N3, and mutation M35).
- Append-only: `appendLines` only calls `appendFileSync`; a trailing line without a line feed gets one added before the next append (T7), LF endings are written (mutation M11 killed), `parseStore` ignores a partial last line, and `check-eval-results.js` compares against `git show <base>:governance/eval-results.jsonl` (added R4 now tests this with a real temporary git repository).
- Resume: kept run lines are keyed by skill, case and trial and are not run again (T6, M8 and M9 killed); results are added only for skills whose runs are all on record and not twice (T7, M10); the `refresh` line is appended once, last (T8, M48 and M49). A throw inside the runner leaves only whole lines (T6; M58).
- Cost is worked out from `usage` and the price table, never from the runner (T3; M38 killed); a run's cost is split between the checks that cite its case and the checks add up to the runs within one millionth of a dollar (T3; M6 and M7 killed). The estimate arithmetic matches the story (characters of SKILL.md, case and EVAL.md divided by 4, two calls per trial, assumed output tokens) and needs no key, no runner call other than `classify`, and writes nothing (T9; M14 to M22 killed).
- Every acceptance criterion has a test that asserts it: AC1 T1 T2 T3; AC2 T4 T5 (and R7, R10); AC3 T6 T7; AC4 T8; AC5 T9 T21; AC6 T10 T11 T20 (and R6); AC7 T12 T13 T14 T22 (and R3, R4); AC8 T15 T16; AC9 T17 T18; AC10 T19.
- Builder flags, answered:
  - `judgeModel` `claude-sonnet-4-6`: the story only requires a `judgeModel` configuration field and does not name one; the sweep script's own `JUDGE_MODEL` constant is `claude-sonnet-4-6`, so the value copies existing practice and is priced. The owner confirmations (O2, O4, O5) do not mention the judge model. Accepted; it is a value the owner may wish to confirm (L2).
  - A partial trailing line leaves a garbage line mid-file once the next append starts on a new line, and `check-eval-results.js` then reports that line as not valid JSON. The story says only that the next append first adds a line feed and that a trailing partial line is ignored when reading; it does not say the check must pass afterwards. Reporting the line is the safer behaviour for an append-only record that is never edited by the engine, so a person must repair it in a pull request. Accepted (L3).
  - Prices: `claude-sonnet-4-6` at $3 and $15 and `claude-haiku-4-5` at $1 and $5 per million tokens, verified 2026-05-12, equal the only price figures in the repository (the header of `scripts/run-model-sweep.js`; `tests/check-model-routing.js` and the experiment manifests carry no different figure). They are about seven months old and the story already requires a person to re-verify them before the first real run (gac-s8c). Accepted (L4).
  - The check script is not added to CI or `package.json`: the contract lists six files and none of them is a CI file, and the plan says so. Confirmed outside the contract.

## Timings (alone, wall time with Node start-up, Windows)

| File | Result | Time |
|---|---|---|
| `tests/check-gac-s8a-eval-refresh.js` | 34 passed, 0 failed (24 builder, 10 added) | 5.9 s (file's own timer 5.6 s; limit 10 s) |
| `tests/check-gac-s7-eval-coverage.js` | 37 passed, 0 failed | 3.0 s |
| `tests/check-gac-s1-check-list.js` | 56 passed, 0 failed | 6.3 s |
| `scripts/check-gate-list.js` | OK, 124 entries | 0.5 s |
| `scripts/check-eval-results.js` | OK | 0.3 s |

`tests/check-pcr-s1-test-runner.js` was not run (known load-related timing test, per the brief). The full suite was not run.

## Mutations (source restored with `git checkout -- <file>` after each and `git status --short` checked; run of `tests/check-gac-s8a-eval-refresh.js`)

62 mutations ran (first pass with the builder's 24 tests; several patterns needed a second run because the files have CRLF endings on disk). 56 were killed (14 of them only after the added tests), 3 survivors are equivalent mutants and need no test. Killed by the builder's tests alone: M1, M3 to M14, M15 to M22, M23, M27, M28, M30, M33, M35 to M38, M40, M42, M46, M47, M48 to M50, M52 to M55, M57, M58, M60 to M62, M65, M67, M68, M70. Table of the rest:

| # | Mutation | Result | Killed by |
|---|---|---|---|
| M1 | stub `run` returns instead of throwing (all three stubs return) | killed | T19 |
| M2 | stub `preflight` alone returns instead of throwing | equivalent (the next call, `classify`, throws the same message and nothing is written) | none possible |
| M3, M4, M5 | run line without model, without date, without cost | killed | T6, T7, T12 |
| M6, M7 | cost not split between checks; split by wrong count | killed | T3 |
| M8, M9 | resume re-runs completed runs; resume skips later trials | killed | T6, T7 |
| M10 | results appended twice on resume | killed | T7 |
| M11, M12, M13 | CRLF written; store rewritten rather than appended; missing line feed not added before the next append | killed | T12; T1; T7 |
| M14, M15 | estimate calls `run`; estimate calls `preflight` | killed | T9, T21 |
| M16 to M22 | estimate trial count, judge input doubling, chars per token, EVAL.md omitted, judge output, judge price, label | killed | T9 |
| M23, M28 | `ruleHash` ignores the rubric content; reads SKILL.md instead of EVAL.md | killed | T15 |
| M24, M25 | currency rule ignores `ruleHash` or `casesHash` | survived the builder's tests; killed by added R1 | R1 |
| M26, M29 | `casesHash` not sorted; omits the path | survived; killed by added R2 | R2 |
| M27 | CRLF not turned into LF before hashing | killed | T16 |
| M30 | `isAppendOnly` accepts edits | killed | T14 |
| M31 | `isAppendOnly` ignores the last earlier line | survived; killed by added R3 and R4 | R3, R4 |
| M32, M34, M72 | check script ignores the base comparison; ignores CRLF; compares the file with itself | survived (every check-script test used `--base none`); killed by added R4 | R4 |
| M33 | check script ignores problems | killed | T13 |
| M35 | engine requires something from `src/web-ui` | killed | N3 |
| M36 | engine reads the key from the environment and writes it | killed | T18 (environment proxy), and T4, T5, T17 |
| M37 | summary total is only the last run | killed | T8 |
| M38 | cost taken from the runner | killed | T3, T8 |
| M39, M41 | covered check with no must-fail case planned; uncovered status not checked | survived; killed by added R6 | R6 |
| M40 | non-rubric check run | killed | T1, T7, T8, T10 |
| M42 | pass mark compared with `<=` for detection | killed | T2 |
| M43 | pass mark compared with `<=` for false alarms | survived; killed by added R5 | R5 |
| M44, M45 | a rate with no runs behind it is 0 rather than null | survived; killed by added R5 | R5 |
| M46, M47 | not-scored counted as detected; `casesRun` set to `casesMapped` | killed | T2; T11 |
| M48, M49 | `refresh` line never appended; appended again on a repeat call | killed | T8; T7 |
| M50 | output hash of the wrong content | killed | T17 |
| M51 | output path guard removed | equivalent (every name segment is already checked by the safe-name pattern, so the guard can never be reached; defence in depth, as the CLAUDE.md rule requires) | none possible |
| M52, M53 | safe name allows a slash; refresh id unchecked | killed | T17 |
| M54, M55 | price check skipped in refresh; preflight skipped | killed | T5; T4 |
| M56 | preflight moved after the plan (the runner is asked about cases first) | survived; killed by added R7 | R7 |
| M57 | judge model price not required | killed | T1 to T4 |
| M58 | run line appended before the output is saved | killed | T3, T6, T7, T12 |
| M60, M61, M62 | unknown kind accepted; missing field ignored; partial tail ignored mid-file | killed | T13 |
| M63 | blank line accepted | survived; killed by added R9 | R9 |
| M64 | latest result of a check picks the first | survived; killed by added R9 | R9 |
| M65 | one trial fewer than configured | killed | T1, T2, T3, T6 |
| M67, M68 | result carries the judge model; every usage priced at the candidate model | killed | T1; T3 |
| M69 | default refresh id timestamp format wrong | survived; killed by added R8 | R8 |
| M70 | detected counted on pass cases (roles swapped) | killed | T2 |
| M71 | result built from every skill's runs rather than its own skill's | equivalent (the result already restricts runs to the check's own case files) | none possible |

Note: M59 and M66 were dropped as no-ops. A first batch of mutation runs was interrupted by a full disk (`fatal: unable to write new index file`, volume C: at 0 free) while the check-script mutation was in place; the file was checked byte-for-byte as the original and restored with `git checkout -- scripts/check-eval-results.js` once space returned. The tree was clean before the added tests were staged.

## Findings

- L1 (fixed): ten behaviours were not asserted by the builder's tests: the currency rule, the order independence and path dependence of `casesHash`, an edit to or removal of the last earlier line, the check script's comparison with the committed copy and its CRLF refusal, null rates and the exact pass-mark boundary for false alarms, the reasons for a covered check with no failing input and an uncovered check with cases, the preflight running before the runner is asked anything, the default refresh id, a blank line and the latest result, and the estimate refusing an unpriced judge model. Added R1 to R10 (10 tests; 24 became 34 passing). 14 mutants are now killed that survived before.
- L2 (accepted, owner may wish to confirm): the judge model is `claude-sonnet-4-6` in `governance/eval-refresh-config.json`. The story and the owner confirmations do not name one; it equals the sweep's `JUDGE_MODEL`. It is recorded on every result, so a later change is visible.
- L3 (accepted): after a part-way write, the engine's next append puts the partial line mid-file; readers ignore it only while it is last, and `scripts/check-eval-results.js` reports it as not valid JSON. The story allows this; recovery is a deliberate pull request.
- L4 (accepted): the prices were verified 2026-05-12 and are the only figures in the repository. gac-s8c requires a person to re-verify them before the real run.
- Three equivalent mutants (M2, M51, M71) show some defensive code is unreachable by design; this is not a defect.

## Controls

`tests/check-gac-s1-check-list.js` (56 of 56), `tests/check-gac-s7-eval-coverage.js` (37 of 37), `scripts/check-gate-list.js` and `scripts/check-eval-results.js` pass. The new file passes 34 of 34. The working tree was clean after every mutation.

## What could not be run

No real model call, network connection or key was used or needed. The full test suite and `tests/check-pcr-s1-test-runner.js` were not run. The production wiring of the runner and the refresh command do not exist in this story (gac-s8b). A browser was not needed.
