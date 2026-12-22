# Definition of Done: the pipeline state integrity script rejects a bad gateChecks record (gac-s22)

**PR:** https://github.com/heymishy/skills-repo/pull/1244 | **Merged:** 2026-12-22 08:56 UTC (merge commit ce77a9229)
**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s22.md
**Test plan:** artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s22-test-plan.md
**DoR artefact:** artefacts/2026-12-14-gates-audit-configurable-checks/dor/gac-s22-dor.md
**Assessed by:** Claude Code (AI assistant), on master after the merge; structure checked against `templates/definition-of-done.md`
**Date:** 2026-12-22

**Outcome:** COMPLETE WITH DEVIATIONS

The deviations are: 16 tests (R1 to R16, shown as TR1 to TR16 in the output) were added by the independent reviewer after the plan, so 94 tests were built against 78 planned; the continuous integration (CI) run beyond the pull request checks and a real `gate-advance` write against the live state were not run; and AC9 (Acceptance Criterion 9) rests partly on the reviewer running the eight other named test files alone, which the story's own test file does not do. No acceptance criterion failed.

This story closes finding M1 (the MEDIUM finding of the independent review of gac-s17a, that the integrity script had no rule for the `gateChecks` record). It adds one new rule, C30 (`checkGateChecks`), to `scripts/check-pipeline-state-integrity.js`: a hard failure like C15 to C29, called from `checkStory` for flat and epic-nested stories before the early return on a missing test plan. A story with no `gateChecks` is untouched. The schema, `src/enforcement/cli-gate-advance.js`, `src/enforcement/cli-advance.js` and the real state file were not touched.

---

## AC Coverage

Layer: every row is asserted by the plain Node story file `tests/check-gac-s22-state-integrity-gatechecks.js` (94 assertions: T1 to T78 as planned plus R1 to R16 added by the reviewer; each test builds its bad record in a temporary folder and runs a copy of the script there). Test numbers below are those of the test plan; the review record groups some rows into ranges, and where a range is all that can be established it is given as a range.

| AC | Satisfied? | Evidence | Verification method | Deviation |
|----|-----------|----------|---------------------|-----------|
| AC1 | ✅ | Criterion: no `gateChecks`, or well formed records (flat and epic-nested; empty `{}`; empty `checks`; all three result words; with and without `ruleFile`; every value at its bound; times with and without a fraction, with `Z` or an offset) exit 0 with no C30 line, and the repository's own state exits 0. Passes (T1 to T7). Reviewer run: the real state passes (943 stories, 0 failures, 167 inline self-tests) and the four real entries holding `gateChecks` (actor `Hamish`) satisfy the rule (T7). | `integration-real-code` | None |
| AC2 | ✅ | Criterion: a wrong record or entry shape exits 1 and names C30, one row per test: `gateChecks` null, text, list, number; nine gate entries; gate names `__proto__` (written through JSON text), `constructor`, `prototype`, empty, 65 characters; an entry null, text or list; an entry lacking `ranAt`, `ruleVersion`, `actor` or `checks`; one extra key. Passes (T8 to T25). | `integration-real-code` | None |
| AC3 | ✅ | Criterion: single wrong fields exit 1 and name C30: `result`, `ranAt`, `ruleVersion`, `actor` and `ruleFile` rows. Passes (T26 to T51). The reviewer added calendar and clock rows beyond the plan (R1 to R16: 2027-02-29, 1900-02-29, 31 April, day 00, minute 60, second 60, no zone, offset hour 24, offset minute 60, a trailing newline, an empty hash, a `ruleFile` lacking `source` refused; 2028-02-29, 2000-02-29, `-05:30` and the last second of a year accepted). | `integration-real-code` | 16 tests added after the plan (R1 to R16): ten mutants of the date-time checks and the empty hash survived the 78 built tests and are killed by them |
| AC4 | ✅ | Criterion: a wrong `checks` exits 1 and names C30: non-list, 51 items, non-object items, an extra key, missing keys, `name` rows. Passes (T52 to T63). | `integration-real-code` | None |
| AC5 | ✅ | Criterion: any refused row on a flat story and on an epic-nested story names C30 for both stories, each by its own id, and a well formed sibling is not named. Passes (T64, and every row of T8 to T63 asserts both shapes). | `integration-real-code` | None |
| AC6 | ✅ | Criterion: the line is a fixed `FAIL [C30]` sentence; no planted marker appears in the output; a gate name over 40 characters or holding characters outside printable ASCII is cut to 40 with each such character shown as `?`; at most 9 C30 lines per story. Passes (T65 to T69). The reviewer probed every field with escape sequences, newlines, NUL, right-to-left marks, 5000-character names, emoji and accents: no control character or escape character reached the output. | `integration-real-code` | None |
| AC7 | ✅ | Criterion: a bad `gateChecks` alone is a failure (exit 1, error stream, failure count line), not a warning; with another violation (C13, an invalid `prStatus`) both are reported; without the record only the other is. Passes (T70 to T72; T72 also passes before the rule exists). | `integration-real-code` | None |
| AC8 | ✅ | Criterion: parity with the live schema in both story shapes (every enum value and the maximal actor accepted; an unlisted key, a value outside the enum, an actor one character over and a missing required key refused); the header comment lists C30 as a failure; the 20 new inline self-tests pass. Passes (T73 to T77). | `integration-real-code` | None |
| AC9 | ✅ | Criterion: the real state file, the schema and the script are byte for byte as before the test run (hashed before and after), nothing is written under the repository, no check compares anything with `origin/master`, and eight other test files pass alone. T78 passes. The reviewer ran the eight other files alone (`check-gac-s17a-record-checks`, `check-bfl-s2-real-ci-failures`, `check-shr1-schema-harness`, `check-b3-boolean-coercion`, `check-wfe-s1-complete-feature-entries`, `check-tst-s1-baseline-triage`, `check-gasb-s1-gate-advance-stage`, `check-gac-s1-check-list`) plus `scripts/check-gate-list.js`: all exit 0. The review record also states the test file has no git call and its only timing is a 60 second child-process hang guard. | `integration-real-code` plus the reviewer's own runs | The eight other files are run alone by the builder and reviewer, not by the story's test file (the plan marked this yellow) |

---

## Source Issue Closure

No source issue. The story answers finding M1 of the independent review of gac-s17a (recorded in `review/gac-s17a-implementation-review.md` and `dod/gac-s17a-dod.md`); that finding is now closed.

---

## Scope Deviations

1. **94 tests, not 78.** The independent review added 16 tests (R1 to R16) after finding that ten mutants of the date-time checks and the empty hash survived the 78 built tests. This is a reviewer addition beyond the plan, not a change to the DoR contract scope (the same three files).
2. **Red-first count differs by one from the plan.** The plan expected 10 tests to pass before the rule existed; 11 did (T72 passes too, because with the `gateChecks` removed only C13 is reported).
3. **The bounds are this story's own decision.** The schema states only the actor bound (at most 100 characters). The others (at most 8 gate entries; gate name 1 to 64 characters and not `__proto__`, `constructor` or `prototype`; `ruleVersion` 1 to 64; `ruleFile` exactly `source` and `hash` with hash 1 to 128; at most 50 checks, each with a name of 1 to 100 and a result of `pass`, `fail` or `not-run`) were chosen by the story and confirmed by the owner (Hamish King, engineering lead) at sign-off on 2026-12-22. Putting the same bounds into the schema is a separate later story, not started.
4. **The calendar parts of `ranAt` are checked directly**, because `Date.parse` accepts 30 February (it rolls over to 1 March).
5. **Files touched:** exactly `scripts/check-pipeline-state-integrity.js` (159 insertions, 3 deletions, CRLF endings kept), the new `tests/check-gac-s22-state-integrity-gatechecks.js` and the new plan, as the contract allowed. The rule runs in CI through `GRANDFATHER_LIST` in `scripts/run-all-tests.js`, so a C30 finding fails the same job as the other rules.

## Test Plan Coverage

**Tests from plan implemented:** 78 planned, 78 built, plus 16 added by the independent reviewer (R1 to R16) = 94 built.
**Tests passing:** 94 / 94 alone (about 1.7 s). `testPlan.totalTests` in the pipeline state should be set to the built count, 94.

**Red-first:** before the rule, 11 passed and 67 failed (the plan expected 10 to pass).
**Independent review (separate agent):** PASS WITH FINDINGS, no high or medium finding. 67 mutations of the C30 code, each run twice (the second with the script's own self-test failures silenced, to show what the test file kills alone): 54 killed by the 78 tests as built; 10 survived (leap year always, the century rule dropped, minute 60, second 60, no zone, the offset hour, the offset minute, day 0, the regex not anchored at the end, an empty rule file hash), all killed by R1 to R16; 3 equivalent mutants (removing the "required key missing" check changes nothing because the later type checks refuse an undefined value).
**Linux check (WSL, node 20, branch merged with master):** gac-s22 94, gac-s17a 43, gasb-s1 88, check list 56, gate list OK (from the pull request body).
**Full suite in a disposable clone merged with master:** 980 files, 2 failed: `check-pcr-s1-test-runner` and `check-p3.5-validate-trace`, both known load-related timing tests and not in this story's files (from the pull request body).
**Pull request checks (`gh pr checks 1244`):** all nine passed: Core browser tests, Cross-tenant isolation spec (20x repeat), Lint typecheck test build, Playwright E2E smoke tests, Run assurance gate, Scenario A E2E (staging), Scenario B E2E (staging), Validate traceability chain, Watermark gate (eval regression detection).

**Open review findings (LOW, accepted, not fixed):**
- L2: the actor length is counted in UTF-16 units where the schema's `maxLength` counts code points, so an actor of 100 emoji would be refused though the schema allows it. The real writer takes an operating system user name, so this cannot occur; counting `[...v].length` is a one-line change if wanted.
- L3: the rule is slightly stricter than the schema's date-time format: a lower-case `t` or `z`, more than nine fractional digits and a leap-second 60 are refused. The real writer uses `toISOString`, so none can occur.
- L4 (note): three mutants are equivalent only because later type checks also refuse an undefined value.

**Not run (stated in the review record and the pull request):**
- CI beyond the pull request checks listed above: not run separately.
- A real `gate-advance` write against the live state file: not run (the rule reads the state and the four real entries pass it, but no new entry was written by the real command).
- The full `npm test` on the main checkout: not run (it makes real git commits); the disposable clone run above stands in for it.

**Follow-ups, not started (owner and orchestrator):**
- A later small story adding the same bounds to the schema, with a test that the script and the schema agree (owner answer to Q4 (Question 4 of the owner confirmations)).
- An optional story making the recorded actor configurable (the actor is the first name `Hamish` for now).
- gac-s17b (reads `gateChecks` from a connected repository's state file) was to be built after this story; this rule is its guard and nothing in it changed here.

## NFR Check

| NFR | Satisfied? | Evidence |
|-----|-----------|----------|
| Performance: bounded walk, no measurable cost | ✅ | At most 8 entries and 50 checks per story; the test file runs alone in about 1.7 s. No timing assertion on the rule itself. |
| Security: strict to the subschema, own keys only, reserved names refused, fixed messages, nothing evaluated or used as a path | ✅ | AC2 and AC6 (T8 to T25, T65 to T69); the reviewer probes found no control character or echoed value in the output. |
| Audit: a failure names the feature and story; the value is never echoed | ✅ | AC6 (T65 to T69). |
| Accessibility | Not applicable | No screen. |

## Metric Signals

Metric 2 (the diagram matches what actually runs): this story moves it by making the repository refuse a bad `gateChecks` record before the status page (gac-s5b) or the connected repository reader (gac-s17b) trusts it as evidence. No measured value is recorded for this story; no metric signal is written.
