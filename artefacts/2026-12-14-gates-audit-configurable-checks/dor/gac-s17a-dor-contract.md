# Contract Proposal: Record each check's result in the repository when the command line passes a stage

**What will be built:** `.github/pipeline-state.schema.json`: the `gateChecks` field in both story shapes (first, ADR-003); `src/enforcement/cli-advance.js`: new exported `recordGateChecks` (reuses `findStory`, the forbidden-name guard and the temporary-file-then-rename write); `src/enforcement/cli-gate-advance.js`: one call after a successful advance, with the fixed failure lines of AC7; `src/enforcement/working-copy-rules.js`: `thresholdRules` also returns the hash it judged (its printed lines do not change); `src/web-ui/routes/gates.js`: one sentence in the Limits list; `governance/check-list.json`: one note (the entry `A gate writes only its own fields`); `tests/check-gac-s2-gates-view.js`: the one quoted sentence; new `tests/check-gac-s17a-record-checks.js`.

**What will NOT be built:** Recording a failed or refused run; any change to what a check tests, to the validators' verdicts, exit codes, streams or messages; any change to `bin/skills advance` or `bin/skills validate` behaviour; any network call; any web page; a history of earlier runs; protection against two commands writing at the same moment; back-filling; any edit to `.github/pipeline-state.json` itself (the schema is edited, the live state file is not; only tests write temporary copies).

**How each AC will be verified:** as `artefacts/2026-12-14-gates-audit-configurable-checks/test-plans/gac-s17a-test-plan.md` (10 criteria; 35 Node tests in one file (T1 to T35); each criterion's tests are in that plan's AC Coverage table). No criterion depends on a browser's layout.

**Assumptions:** `gate-advance` leaves the state untouched on a failed validation (checked in the source and by gac-s10c1b's own criteria); validators return `checks` with results `pass`, `fail` and `not-run`; the schema defines a story twice; `governance/check-list.json` line 3421 and `routes/gates.js` line 131 hold the sentence the story changes, and no other cited line in the check list moves (the builder confirms with `node scripts/check-gate-list.js`).

**schemaDepends:** []

**Estimated touch points:** Files: .github/pipeline-state.schema.json, src/enforcement/cli-advance.js, src/enforcement/cli-gate-advance.js, src/enforcement/working-copy-rules.js, src/web-ui/routes/gates.js (one sentence), governance/check-list.json (one note), tests/check-gac-s2-gates-view.js (one sentence), tests/check-gac-s17a-record-checks.js (new). Read and run unchanged: the 11 existing files listed in the test plan, `scripts/check-pipeline-state-integrity.js`, `scripts/check-gate-list.js`.

**Contract check against the test plan (B1 rule):** every file in the exclusion list above was checked against the plan's tests; none has a test assertion that requires editing it (files read through their exports, or run unchanged, are not edited). Every file a test asserts against that the story edits is in the edit list.

**Layout classification (B2 rule):** None: the story has no screen, so no criterion is layout dependent (rule B2 of CLAUDE.md).
