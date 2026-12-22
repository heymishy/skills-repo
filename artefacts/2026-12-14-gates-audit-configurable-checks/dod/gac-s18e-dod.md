# Definition of Done: Print an organisation's added checks as advisory lines on the command line and in continuous integration (gac-s18e)

**PR:** https://github.com/heymishy/skills-repo/pull/1236 | **Merged:** 2026-12-22 (merge commit da028819e)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18e.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s18e-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s18e-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

`releaseReady` is not set for this story: it was not asked for. The change prints an organisation's added checks as advisory lines on the command line (`bin/skills validate` and `gate-advance`, to standard error after the platform output) and in the continuous integration (CI) pull request report (definition of ready only). The lines never block and never change an exit code or the state written. On any fault one fixed line is printed. The deviations are: tests were added after the plan (nine, from the independent review), the planned test count was not built one for one (the plan merged several numbered cases), and two planned verifications were not run (a real pull request workflow in GitHub Actions, and verification scenario 7). They are listed under Scope Deviations and Test Plan Coverage.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s18e-advisory-lines.js` (50 tests built by the builder, 59 passing after the independent review added R1 to R9 (nine reviewer tests)). The test plan numbered its cases T1 to T56, N1 and H1 to H6, and the plan for the build says a few numbered cases were merged into one test where they share a fixture; so the tests are named by the plan's ranges below and no single test number is claimed beyond what the test plan and the review record state.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: for a version 2 file with an added check for the stage of the gate being validated, `skills validate` prints one `ADVISORY org-check:<name>: pass` or `fail: <message>` line per check after the platform lines, in the file's order, with the exit code and platform lines unchanged. Passes (T1 to T12 of the test plan, including the gate-to-stage mapping equal to the web's live `STAGE_GATES` in T2). The review confirms every criterion has a real assertion and that stage filtering holds (R3 added after a survivor). | `integration-real-code` | R3 added after review: entries for other stages were kept when the artefact could not be read |
| AC2 | ✅ | Criterion: a failing `block` mode check prints the advisory line with `(blocks on the web only)`; nothing is refused, the exit code is the platform's, and the state `gate-advance` writes is byte for byte what it writes without the file. Passes (T13 to T19; T16 compares the state bytes). | `integration-real-code` | T16 drops every key ending in `At` plus `updatedAt` and `lastUpdated` before comparing (review finding L2, accepted): wider than the one timestamp the platform writes |
| AC3 | ✅ | Criterion: with a version 1 file, no file, a malformed or unreadable file, an added check for another stage, or a gate with no stage (`branch-complete`, `definition-of-done`), the output and exit code are those of before the story. Passes (T20 to T31). R4 pins that gate names such as `constructor` get no stage. | `integration-real-code` | R4 added after review: an inherited property name used as a gate name was not covered |
| AC4 | ✅ | Criterion: the pull request report lists the added checks for `definition-of-ready` after its own lines as `ADVISORY (organisation rules): org-check:<name>: pass` or `fail: <message>`, from the base branch file, the head file when it repairs a base with no valid rules, or the checked out file in a local run (with the ` (local run)` suffix), and the job's exit code is unchanged. Passes (T32 to T40; T34 shows the base file, not the head file, is judged). Exercised through `reportOrganisationRules` with a base reader double and `validate --story --ci` locally, not in GitHub Actions. | `integration-real-code` | A real pull request workflow in GitHub Actions was not run (see Test Plan Coverage) |
| AC5 | ✅ | Criterion: an artefact over 1 MB, an unreadable artefact, a path outside the repository or an entry the judge cannot judge prints `ADVISORY org-check:<name>: not judged: <reason>`, never `fail`, exit code unchanged. Passes (T41 to T46). R5 pins that a sibling directory whose name starts with the root name is refused; R9 pins that an unreadable artefact in CI is reported. | `integration-real-code` | R5 and R9 added after review |
| AC6 | ✅ | Criterion: control characters and line separators in a message or name are shown as `\uXXXX`, the line is one line, and a line over 300 characters is cut (keeping the `(blocks on the web only)` and `(local run)` markers). Passes (T47 to T51). R2 pins that DEL and the C1 range are escaped. | `integration-real-code` | R2 added after review. The cut is by UTF-16 code unit, so a cut can end a line in a lone surrogate (review finding L3, accepted, no test covers it) |
| AC7 | ✅ | Criterion: any fault while building the lines prints one fixed line `ADVISORY org-check: the advisory lines could not be produced` after the platform lines, with the exit code and platform output unchanged; the judge is called at most once per run. Passes (T52 to T56). R1 (a fault escaping the advice module is caught in `bin/skills`), R6 (a fault in `adviceForCommand` not rethrown), R7 (the fault line keeps the local-run suffix) and R8 (a CI fault not rethrown) added after review. | `integration-real-code` | R1, R6, R7 and R8 added after review: each killed a surviving mutation |

---

## Source Issue Closure

No source issue.

---

## Scope Deviations

1. **Nine tests added after the plan.** The independent review found nine surviving mutations among 40 and added R1 to R9 to the new test file (50 became 59 passing); each added test kills its mutation.
2. **No edit outside the contract.** The change touches `src/enforcement/added-check-advice.js` (new), additive edits to `src/enforcement/working-copy-rules.js` (two new functions, existing ones untouched), `src/enforcement/governance-package.js` (`reportOrganisationRules` appends the lines in the three branches that judge a valid file) and `bin/skills` (`writeAdvice`, run after `validate` and after `gate-advance`), the plan, the review record and the new test file. `src/enforcement/cli-outer-loop.js`, `src/enforcement/cli-gate-advance.js` and `governance/check-list.json` are unchanged (the check list cites them line by line); `scripts/check-gate-list.js` reports 124 entries matching.
3. **A stale test in an already merged file failed in the full suite, outside this story.** `check-gac-s8b-model-runner` T13 (a build-time scope check) fails only for a branch that edits `src/web-ui/server.js`; this branch does not, the failure came from the other story merged into the same disposable clone (gac-s11a), and it was fixed separately in pull request 1234.

## Test Plan Coverage

**Tests from plan implemented:** the plan numbered T1 to T56, N1 (a time check) and H1 to H6 (hygiene); the build merged some numbered cases into one test, and 50 tests were built before review. The exact planned total in the same unit as the built count is not stated in the artefacts, so no planned-versus-built difference is claimed beyond the nine reviewer additions.
**Tests passing:** 59 / 59 in `tests/check-gac-s18e-advisory-lines.js` (about 7 seconds alone on Windows). All nine CI checks listed by `gh pr checks 1236` passed: Core browser tests, Cross-tenant isolation spec (20 repeats), Lint typecheck test build, Playwright end-to-end smoke tests, Run assurance gate, Scenario A end-to-end (staging), Scenario B end-to-end (staging), Validate traceability chain, and Watermark gate.

**Red-first:** before the build the file ran 16 passed (the "nothing changes" controls and hygiene checks) and 34 failed.
**Independent review:** PASS WITH FINDINGS, no high or medium finding (`review/gac-s18e-implementation-review.md`). 40 mutations: 29 killed by the builder's tests, 9 survivors killed by the nine added tests R1 to R9, two equivalent mutants (M39 and M40, no test possible). Low findings accepted: L2 (T16 drops every key ending in `At`) and L3 (the cut by UTF-16 code unit can end a line in a lone surrogate). One note: a fail line for an entry with no message and no judge detail would end with `fail: ` and a trailing space; the judge always supplies detail, so it is not reachable through the reader.
**Linux check (WSL, node 20):** on the branch merged with current master, gac-s18e 59, CI report 78, gate-advance stage 88, check list 56, gate list OK.
**Full suite in a disposable clone** (this branch and gac-s11a merged with master): 973 files, 4 failed: three known load-related timing tests (`check-pcr-s1-test-runner`, `check-p3.5-validate-trace`, `check-rb-s3-harness-agnostic-instructions`) and `check-gac-s8b-model-runner` T13 (the stale scope check described in Scope Deviations, fixed in pull request 1234). None of the four is in this story's files.

**Not run (planned or implied by the plan, owner or engineering lead to run):** a real pull request workflow in GitHub Actions (the CI report was exercised through `reportOrganisationRules` with a base reader double and through `validate --story --ci` locally); and verification scenario 7 of `verification-scripts/gac-s18e-verification.md` (a one-time check on a real local checkout, to be run by the engineering lead).

## Owner-confirmed behaviour and open items

- **A block-mode check that could not be judged never blocks** (owner decision recorded in `decisions.md`, 2026-12-22, given for gac-s18c). This story makes that visible only on the command line and in CI, as `not judged` advisory lines; it is not yet visible on the gates view, which is the work of gac-s18d (not built).
- **Open findings:** L2 and L3 above are accepted, not fixed. No other open finding.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: under 1 second added with a 1 MB artefact and ten entries | ✅ | Planned check N1 (best of three) is in the test file; it passes within the 59. The exact measured figure is not recorded in the artefacts read. |
| Security: pure, no value run, values escaped and bounded | ✅ | AC6 and AC7: control characters escaped, lines cut at 300 characters, one fixed fault line; hygiene check H4 (no environment, network or process use in the new module) is in the plan and the test file. |
| Accessibility | Not applicable | None identified in the story; no screen. |
| Audit | Not applicable | None identified in the story. |

## Metric Signals

No metric signal is recorded for this story. It serves Metric 2 (the diagram matches what actually runs) and Metric 5 (tenants use the configurability) in the story's linkage, but no measured value moves from this story alone.

## Follow-ups

- gac-s18d (organisation checks shown in the gates view) is the surface that will show an unjudged block-mode check on the web.
- The engineering lead to run verification scenario 7 on a real local checkout, and to confirm the report on a real pull request when one next touches a story's definition of ready.
