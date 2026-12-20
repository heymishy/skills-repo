# Report, in continuous integration, how a story fares against the base branch's rule file (advisory) — Implementation Plan

> **For agent execution:** single session, one pull request. This story consumes the injectable adapter `readBaseBranchFile` that gac-s10c3a defines and wires; it defines no new adapter, so there is no separate wiring task. The report takes the reader as its third parameter. The one-line wiring from gac-s10c3a stays in `bin/skills`, now inside the same `try` as the report.

**Goal:** Make every test in the gac-s10c3b test plan pass (72 numbered tests T1 to T72 and 3 non-functional tests N1 to N3, 75 in all) with no scope beyond the story's 16 acceptance criteria (ACs: AC1 to AC14 with AC1b and AC10b).
**Branch:** `feature/gac-s10c3b`
**Worktree:** `.worktrees/gac-s10c3b`
**Test command:** `node tests/check-gac-s10c3b-ci-report.js`. The full suite is not run in this worktree (it makes git commits). Also run the files that read what changes, each unchanged: `tests/check-gac-s10c3a-base-rules-reader.js`, `tests/check-gac-s10c1b-cli-thresholds.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10c1a-web-thresholds.js` and `node scripts/check-gate-list.js`. No `node_modules` is created in the worktree; `NODE_PATH` points at the main checkout's `node_modules`.

## File map

```
Create:
  tests/check-gac-s10c3b-ci-report.js - the story's tests; one temporary install that is also a git repository (all base branches written by one git fast-import), nothing written under tests/
  tests/fixtures/gac-s10c3b/check-list-before.json - byte copy of governance/check-list.json on master before any edit (first build step)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10c3b-plan.md - this plan
  artefacts/2026-12-14-gates-audit-configurable-checks/review/gac-s10c3b-implementation-review.md - the independent review record
Edit:
  src/enforcement/working-copy-rules.js - new export judgeRuleBytes(bytes); loadWorkingCopyRules calls it and returns the same object minus rejections
  src/enforcement/governance-package.js - findDorArtefact (extracted from checkHGates, shared), reportOrganisationRules, both exported
  bin/skills - inside the --ci branch: the wiring call and the report call sit in one try/catch before checkHGates; the report is printed after checkHGates's own output
  governance/check-list.json - the ci.note of the entries selected by evidence extended by one space and the fixed sentence
Read only / run unchanged: src/enforcement/base-rules-reader.js, scripts/read-base-rules.js, tenant-rules.js, platform-floors.js, cli-outer-loop.js, .github/workflows/assurance-gate.yml (not edited)
```

## Tasks

1. Frozen results: run the unchanged `checkHGates` over the five cases of T41 to T45 in the test's temporary install (signed-off, passes, H2 fails, no DoR file, same slug in two feature folders) and write each result as a literal; copy `governance/check-list.json` to `tests/fixtures/gac-s10c3b/check-list-before.json`. Both done before any production edit.
2. Test file first, red run recorded below.
3. `judgeRuleBytes(bytes)` in `working-copy-rules.js` (the part of the loader after the read), returning the four states with `rejections` on `valid` only; the loader calls it.
4. `findDorArtefact(storySlug, repoRoot)` extracted from `checkHGates` (same first-match-in-folder-order rule), shared by the report.
5. `reportOrganisationRules(storySlug, repoRoot, readBaseBranchFile)`: the decision table, the version line first, the H2 line taken from the `checks` array, a rejected value and name printed as one escaped line, returned as `{ stdout: '', stderr }`, nothing written to the process.
6. `bin/skills`: the wiring call and the report call in one `try`; on any fault only the single line `ADVISORY (organisation rules): the report could not be produced`; the exit code stays that of `checkHGates`.
7. `governance/check-list.json`: extend the note of the 14 entries selected by evidence (the test selects by evidence and never asserts 14).
8. Run the story test file alone (timed), the regression files and the gate list check.
9. Independent review with at least 15 mutation checks; fix findings; re-run surviving mutations against any new tests.

## Decisions made while planning (not stated in the story)

- A reader outcome that is not one of the five (including a throw) is a fault: the report throws, `bin/skills` prints the single fault line.
- The no-definition-of-ready line carries no ` (local run)` suffix: the story gives its exact text and says nothing else is printed.
- In the repair row the rejections are taken by judging the head file's bytes a second time (`judgeRuleBytes`) because `loadWorkingCopyRules` must keep returning the same object as before.
- Absent base with a head entry of any kind (valid, malformed or a folder): the "not applied" line is printed (test T8, pinned by the test plan).
- The test data for the below-floor head differs from the test plan's example: the interpreter rejects a Given/When/Then minimum above the acceptance criteria minimum as well, so the plan's `1, 4` head gives two rejections and an H2 pass; the test uses `5, 1` (one rejection, an H2 fail) so AC3's "one line" case is real.
- `bin/skills` computes the report before `checkHGates` but prints it after, so the wiring call stays before `checkHGates(storySlug` as the gac-s10c3a source test requires, and the existing output order is unchanged.
- Test T49 ("git cannot be started") is built to what the merged reader does: a git process that does not start is `ref-unavailable`, so the report says `FAIL the base branch could not be read; re-run this job` and the exit code is unchanged. The story's AC10 example "git cannot be started prints the could-not-be-produced line" cannot be met without changing the gac-s10c3a reader (out of this story's contract); recorded for the owner. The fault line is proved by T50 (reader unwired) and T35 (reader throws).

## Red-first evidence

Red run, 2026-12-21, before any production edit (`node tests/check-gac-s10c3b-ci-report.js`): `[gac-s10c3b] 12 passed, 63 failed`. The 12 that passed are the regression guards and controls meant to pass before the build: T39 (the loader's result shape), T41 to T44 (frozen `checkHGates` results), T62 (the named variables, trivially equal while no report exists), T64 (the gate list check), T66 and T67 (the check list changes nothing else, no cited line), T68 (no nested runs by default), T71 (workflow untouched) and T72 (the control). The other 63 failed because `reportOrganisationRules`, `judgeRuleBytes` and `findDorArtefact` did not exist and the check list notes were not extended. The tests were committed and pushed before the implementation (commit `dddef4c6d`).
