# Map every AI-judged check to a test case set or mark it uncovered — Implementation Plan

> **For agent execution:** single session, /tdd task by task.

**Goal:** Make every test in the gac-s7 test plan pass, writing the failing tests first, with no scope beyond the tests and ACs (Acceptance Criteria).
**Branch:** `feature/gac-s7`
**Worktree:** `.worktrees/gac-s7`
**Test command:** `node tests/check-gac-s7-eval-coverage.js` (the full suite is not run in this worktree, because it makes real git commits)

---

## File map

```
Create:
  governance/eval-coverage.json        — the hand-entered mapping: every model-judged check to its cases or "uncovered" with a reason
  src/enforcement/eval-coverage.js     — all rules: load, verify cited files and lines, count, stale rubric corpus paths (ADR-013 (shared governance package))
  scripts/check-eval-coverage.js       — thin command line wrapper; exit 0 or 1
  tests/check-gac-s7-eval-coverage.js  — plain Node tests on made-up fixture trees plus the repository
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s7-plan.md — this plan
```

Model class for every task: balanced. No other file changes; no rubric (`skills/*/EVAL.md`) is edited.

## Data shape used by every task

- Mapping: `{ schemaVersion, note, mustFailRule, entries[] }`. Entry: `{ check, status: "covered"|"uncovered", reason, cases[] }`.
- Case: `{ id, check, kind: "corpus"|"manifest", file, heading (manifest only), evidence{line,text}, anchor{file,line,text}, role: "must-fail"|"pass", why }`. `evidence` quotes a line of the case file (or the manifest heading line) so the file-to-case-id link is checked; `anchor` quotes the line (usually a rubric "Corpus anchors" line) that states what the case measures.
- A reference is good when the named line of the named file contains the quoted text. Same rule as `scripts/check-gate-list.js`.
- Effective status is computed, not trusted: an entry reads covered only if it has at least one `must-fail` case. A declared "covered" set with none reads uncovered with the reason. "Neither" = a model-judged check-list entry absent from the mapping, or a mapping entry with neither cases nor a reason.
- `must-fail` rule (written in the mapping): the cited anchor states a failing outcome for that case (score 0.0 or at most 0.4, an expected HIGH finding or FAIL verdict, a block that must fire, or a required behaviour whose absence the dimension's own table scores 0.0). Passing-only anchors (1.0, 0.7 minimum) and "Any case" anchors name no input, so they do not count.

## Module interface

```js
module.exports = {
  loadMapping(root) -> object,
  modelJudgedIds(root) -> string[],                // from governance/check-list.json
  verifyCase(root, check, c) -> string[],          // problems naming check and case
  evaluate(root, mapping, ids) -> {errors, entries:[{check,status,reason,cases}], counts:{covered,uncovered,neither,total}},
  stalePaths(root) -> [{skill, stated, real, realExists}],
  runCheck(root) -> {errors, entries, counts, stale},
};
```

---

## Tasks (each: failing test, run RED, minimal code, run GREEN)

### Task 1: effective status and the count (AC1, AC3, AC4)
Tests: five fixture entries, two mapped, three uncovered, none absent; 10-entry fixture gives covered 3, uncovered 6, neither 1; a case set with only a pass case reads uncovered with a reason; a case with no check id fails naming the case.
Code: `evaluate`, `verifyCase` shape checks.

### Task 2: cited files and lines (AC2)
Tests: a cited corpus file that is missing exits 1 naming the check and file; a quoted anchor line that changed fails naming the check; a manifest heading that is gone fails naming the check; an anchor file (rubric) that does not exist fails naming the check.
Code: file and line verification in `verifyCase`; wrapper `scripts/check-eval-coverage.js` with `--root`.

### Task 3: stale corpus paths (constraint)
Tests: fixture rubrics with the `.github/skills/<skill>/corpus/` path are listed with the real folder; no rubric written.
Code: `stalePaths`; the wrapper prints each one.

### Task 4: the real mapping (AC1, AC3; separate task, hand entry)
Hand-enter `governance/eval-coverage.json` from the rubrics' own "Corpus anchors" sections and the corpus case files. Tests (integration): every model-judged entry of the real check list is accounted for; neither is zero; the script exits 0 on the repository; EVAL files hash identically before and after; finishes under 30 seconds; runs with an empty environment and makes no network call (the module requires no network module).

### Task 5: verification
Run the story's tests, `scripts/check-gate-list.js`, `scripts/check-eval-coverage.js`, `scripts/check-pipeline-state-integrity.js`, `scripts/ci-lint.js`. Not `npm test`.

## Decisions the person must be able to review

Which cases count as inputs the check must fail is a human judgement; each `why` states it. Dimensions whose anchors give only passing scores, or only "Any case", read uncovered. The definition-of-ready and definition-of-done rubrics have no "Corpus anchors" at all, so their dimensions read uncovered even though corpus folders exist.
