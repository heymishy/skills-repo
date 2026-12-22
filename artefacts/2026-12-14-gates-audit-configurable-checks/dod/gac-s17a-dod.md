# Definition of Done: record each check's result in the repository when the command line passes a stage (gac-s17a)

**PR:** https://github.com/heymishy/skills-repo/pull/1239 | **Merged:** 2026-12-22 (04:21 UTC, merge commit b7c48242350f9af68923bec32022cabdda5df48c)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s17a.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s17a-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

The deviations are: more tests were built than planned (38 built against 35 planned, then 5 more added by the independent reviewer, 43 in all); three existing test files were edited outside the list in the definition of ready contract and a fourth edit (the `H2` check of `tests/check-gac-s18e-advisory-lines.js`) replaced a stale scope check; one medium review finding (M1) is still open; and some checks were not run (listed under Test Plan Coverage). `releaseReady` is not set for this story: it was not asked for.

When the command line passes a gate (`gate-advance` exits 0), it now records one `gateChecks` object for that gate on the story's own entry in the pipeline state file, holding the checks' names and results, the time, the rule version, the actor and (for the three threshold gates) the rule file. A failed or refused run records nothing and leaves the state file byte for byte as it was.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s17a-record-checks.js` (43 tests: 38 built by the builder, whose numbering added `T6b`, `T8b` and `T30b` to the planned T1 to T35, plus R1 to R5 (the five tests the independent reviewer added)). Test numbers are taken from the test plan and the review record; where the plan gives a range for a criterion, the range is stated. Mutation numbers are those of the review record.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: the schema accepts the `gateChecks` record in both story shapes (flat and epic nested), and the schema and the integrity script reject a result `passed` and an unknown property. Passes (T1 to T5 per the plan). The schema was changed first (ADR-003 (Architecture Decision Record 003: schema first)). The reviewer's R5 adds negative cases for each schema keyword in both shapes and checks the two definitions are identical. Mutations 42 to 44 and 49 are killed; mutations 45 to 48 and 50 survived the builder's tests and were killed by R5. | `integration-real-code` | The repository's own integrity script does not check `gateChecks` (finding M1, open; see below), so a bad hand-written record still exits 0 there. The strict schema walker in the new test is what enforces the schema |
| AC2 | ✅ | Criterion: a passing gate records one entry per check in the validator's order with name and result, plus time, rule version, actor and (threshold gates) rule file, and every other field equals what `advance` alone writes. Passes (T6 to T9 per the plan, with `T6b` and `T8b` added). Mutations 12 to 18 and 38 to 41 are killed. | `integration-real-code` | Two tests added to the plan (`T6b`, `T8b`) |
| AC3 | ✅ | Criterion: a check that does not apply is recorded as `not-run`, never `pass`. Passes (T10, `T6b`, T16). Mutation 3 is killed. | `integration-real-code` | None |
| AC4 | ✅ | Criterion: a failed or refused gate records nothing, the state file is byte identical, and the exit code, streams and messages are unchanged. Passes (T11 to T15). Mutations 1 and 26 are killed. | `integration-real-code` | None |
| AC5 | ✅ | Criterion: the recorded names and results equal the `validate()` per-check list, and the recorded `ruleVersion` equals the web's `ruleVersionOf`. Passes (T16 to T18). Mutations 13 and 14 are killed. | `integration-real-code` | None |
| AC6 | ✅ | Criterion: a second run replaces only that gate's entry; other gates, other stories, other fields and `feature.updatedAt` are unchanged. Passes (T19 to T21, plus R3 which checks the exact bytes written and that only `gateChecks` of the named story changes). Mutations 28, 29 and 32 are killed; mutations 33 to 35 survived the builder's tests and were killed by R3. | `integration-real-code` | R3 added after review |
| AC7 | ✅ | Criterion: when the record write fails, the exit code and the advance's own write stay and stderr ends with `Check results were not recorded: the state file could not be written.`; when the state file is not valid JSON by then, the line ends `the state file could not be read.`. Passes (T22 to T24, plus R2 which checks the advance's own stderr text stays first). Mutations 2, 20, 21, 30, 31 and 37 are killed; mutation 19 survived the builder's tests and was killed by R2. | `integration-real-code` | R2 added after review. Limit accepted (L1): a hard crash between the two writes leaves the stage advanced with no record and no line |
| AC8 | ✅ | Criterion: `bin/skills advance` and `bin/skills validate` record nothing. Passes (T25, T26). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the Limits text on the gates view and the check list note say a gate writes its own fields and, on a pass, the record of its checks; the quoting test is updated; no cited line moves. Passes (T27 to T29). `cli-outer-loop.js` is untouched and the only edits in `cli-gate-advance.js` are at line 9 (same line) and after line 221; `tests/check-gac-s1-check-list.js` and `scripts/check-gate-list.js` pass (124 entries match). Mutation 22 is killed by T29. | `integration-real-code` | None |
| AC10 | ✅ | Criterion: the actor is cut to 100 characters and cleaned, nothing is stored under a forbidden name, and the state stays valid. Passes (T30, `T30b`, T31, T32, plus R1 which stores an empty, numeric, null, undefined or object user name as `unknown`). Mutations 7, 8, 11, 24 and 25 are killed; mutations 9 and 10 survived the builder's tests and were killed by R1. | `integration-real-code` | `T30b` added to the plan and R1 added after review. Limit accepted (L3): Unicode line and paragraph separators and bidirectional marks pass through the actor |

---

## Source Issue Closure

No source issue. This story is one of two that replace the earlier gac-s17 (split on 2026-12-21); the reading side is gac-s17b.

---

## Scope Deviations

1. **43 tests, not 35.** The plan listed 35 (T1 to T35). The builder built 38 (adding `T6b`, `T8b` and `T30b`); the independent reviewer added R1 to R5 to kill survivors, giving 43. `testPlan.totalTests` in the state file should be set to the built count, 43.
2. **Out-of-contract edits to three existing tests** (reviewed as narrow, intent kept), made because the record changes what `gate-advance` writes: `tests/check-gasb-s1-gate-advance-stage.js` T7 (the story comparison now ignores `gateChecks` on the after side), `tests/check-gac-s18e-advisory-lines.js` T15 (`stripClock` drops `gateChecks`, which holds the rule file hash), and `tests/check-gac-s10c3b-ci-report.js` T66 (ignores the changed note on the one check list entry `check:cli:gate-fields`, which this story changes by contract).
3. **A fourth edit outside the contract's list:** the `H2` check in `tests/check-gac-s18e-advisory-lines.js` (commit 7e883f85c) compared three files against origin/master and so failed for any later branch that edited them. It was replaced with a text check that the validator and `gate-advance` do not load the advice modules and that `bin/skills` does; its `H3` now expects `ruleFile` among the returned keys. This is weaker in one way (it no longer detects unrelated edits to those files). Accepted by the reviewer (L2); the owner should know it was changed.
4. **A failure seen in the full suite in a disposable clone that was a stale scope test, not this story:** `check-gac-s11a-rule-check` `H6` failed in the clone made before pull request 1238 reached master; with master merged into the branch it passes (72 of 72).

## Test Plan Coverage

**Tests from plan implemented:** 35 planned, 38 built, 43 after the reviewer's R1 to R5.
**Tests passing:** 43 of 43 alone (3.5 s with Node start-up on Windows, per the review record).

**Red-first:** before the implementation, 13 passed (the regression guards and controls) and 25 failed of 38.
**Independent review:** PASS WITH FINDINGS, by a separate agent session. No high finding; one medium (M1) and four low (L1 to L4). 51 mutations ran: 14 survived the builder's tests; R1 to R5 killed 12 of those; two remain and are equivalent (mutation 0 and mutation 23).
**Linux check:** WSL (Windows Subsystem for Linux), Node 20, on the branch merged with master: gac-s17a 43, gac-s18e 59, gasb-s1 88, CI report 78, gates view 50, check list 56, gate list OK.
**Full suite in a disposable clone:** 974 files, 4 failed: three known load-related timing tests (`check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`) and the stale `check-gac-s11a-rule-check` `H6` described above (cleared by merging master).
**CI on the pull request (`gh pr checks 1239`, read after the merge):** all nine checks passed: Core browser tests, Cross-tenant isolation spec (20 times repeat, zero tolerance), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate (eval regression detection).

**Not run:**
- `bin/skills gate-advance` against the live `.github/pipeline-state.json`: the reviewer never edits it, and every run used temporary folders. The first real use will be the orchestrator's own state commands after this record merges; the owner or orchestrator should confirm the `gateChecks` entry that appears is as expected.
- CI beyond the checks listed above.
- A manual or real-world check that the status page reads the field: nothing reads `gateChecks` yet (gac-s5a and gac-s17b are separate stories).

## Open findings and owner items

- **M1 (MEDIUM, open, for the owner):** `scripts/check-pipeline-state-integrity.js` does not check `gateChecks`, and the repository's own schema validator ignores `enum` and `additionalProperties`, so a bad hand-written record (result `passed`, an extra key, a text `ranAt`, a numeric `ruleVersion`) exits 0 (confirmed by the reviewer in a temporary folder). Recommended: a follow-up story adds an integrity rule (each `gateChecks` entry has the four required keys and results from the three values) before gac-s5b and gac-s17b read the field. Not a defect of this story's contract; no such story is written yet.
- **L1 (low, accepted):** the advance and the record are two separate writes; a hard crash between them leaves the stage advanced with no record.
- **L2 (low, accepted):** the `H2` rewrite described under Scope Deviations.
- **L3 (low, accepted):** only ASCII control characters are removed from the actor; Unicode line separators and bidirectional marks pass through (harmless in JSON; the web side escapes on output, which gac-s5a is to confirm).
- **L4 (low, accepted):** the entry key is the gate name as typed, so `definition-of-ready` and `dor-signed-off` can each hold an entry for one story; bounded at eight entries per story.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: one extra read and write only on a pass; the new test file under 30 seconds | ✅ | The new file runs alone in 3.5 s (review record timings). The extra write happens only after a passing `advance`. |
| Security (MC-SEC-01, untrusted input): bounded actor, no artefact text stored, no network, atomic write | ✅ | AC10 and mutations 5 to 8 killed; the write is a temporary file then a rename, removed on failure (mutations 30 and 31). The weaker points are the low findings L3 and L1. |
| Accessibility | Not applicable | No screen. |
| Audit: each run carries time, actor, rule version and rule file hash | ✅ | AC2 (T6 to T9). |

## Metric Signals

Metric 2 (the diagram matches what actually runs) is moved only once a reader of the record exists (gac-s5a, gac-s17b); no measured value is recorded for this story, and none is claimed.
