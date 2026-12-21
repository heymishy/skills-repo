# Judge an added check with one of four fixed check types, and reserve the identifier prefix — Implementation Plan

> **For agent execution:** single session, TDD (test driven development) task by task.

**Goal:** Make every test in the gac-s18b test plan pass (T1 to T62), writing the failing tests first, with no scope beyond the story's ACs (Acceptance Criteria).
**Branch:** `feature/gac-s18b`
**Worktree:** `.worktrees/gac-s18b`
**Test command:** `node tests/check-gac-s18b-added-checks.js`. The full suite is not run in this worktree. Also run `node tests/check-gac-s1-check-list.js` and `node scripts/check-gate-list.js`, and any test that lists the files of `src/enforcement/` or the exports of `check-list.js`.

## File map

```
Create:
  tests/check-gac-s18b-added-checks.js        — T1 to T62 of the test plan (Task 1, committed failing)
  src/enforcement/added-checks.js             — evaluateAddedChecks, buildOrgCheckId, ORG_CHECK_PREFIX, ADDED_CHECK_TYPES (Task 2)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s18b-plan.md — this plan
Edit:
  src/enforcement/check-list.js               — checkList refuses an entry id that begins org-check: (Task 3); the file is cited by no entry of governance/check-list.json, so no citation changes
Not edited: src/enforcement/cli-outer-loop.js, governance/check-list.json, scripts/check-gate-list.js
```

Model class for every task: balanced.

## Tasks

1. Write the test file; run it; record the red counts below; commit it failing.
2. Write `added-checks.js`: pure; no `require`; text only compared as literal text; a regular expression literal is allowed for fixed line shapes. Decisions (owner confirmed): the field label compares ignoring case and surrounding spaces and the first line with that label is judged; a heading inside a fenced code block counts; an artefact over 1048576 UTF-8 bytes gives `not-run`, never a failure.
3. Add the reserved-prefix refusal to `checkList`; run the neighbours.

## Red record

Recorded before any source edit: `node tests/check-gac-s18b-added-checks.js` gave 7 passed, 55 failed (the 7 that pass without the module are T50, T51, T52 because a missing module also throws, and T56, T57, T58, T61 which only read the existing list). The module did not exist yet.

## Green record

After the module and the one refusal in checkList: `node tests/check-gac-s18b-added-checks.js` 62 passed, 0 failed (about 1.0 s alone; T60 best of five 9.3 ms). `tests/check-gac-s1-check-list.js` 56 passed (7 s). `scripts/check-gate-list.js` exit 0. Neighbours that list or read files under src/enforcement/: check-gac-s10c3a (45 passed, 33 s), check-gac-s10c4a (53 passed), check-gac-s7-eval-coverage (37 passed), check-t3m1-fields (18 passed), watermark-gate (13 passed). No line of a file cited by governance/check-list.json changed.
