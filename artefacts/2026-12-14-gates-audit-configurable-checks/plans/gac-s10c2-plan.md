# Apply an organisation's stricter stage modes on the web — Implementation Plan

> **For agent execution:** single session, in one pull request. No injectable adapter is introduced (the mode arrives through the already resolved `rules` object), so there is no wiring task in this story.

**Goal:** Make every test in the gac-s10c2 test plan pass with no scope beyond the story's 14 ACs (Acceptance Criteria).
**Branch:** `feature/gac-s10c2`
**Worktree:** `.worktrees/gac-s10c2`
**Test command:** `node tests/check-gac-s10c2-web-modes.js`. The full suite is not run in this worktree (it makes git commits). Also run the suites that read what changes: `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10c1a-web-thresholds.js`, `tests/check-gac-s10c1b-cli-thresholds.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, the gac-s10b1* suites, `node scripts/check-gate-list.js` and `node scripts/check-journey-fixture-usage.js tests/check-gac-s10c2-web-modes.js`.

## File map

```
Create:
  tests/check-gac-s10c2-web-modes.js - the story's tests (53: 3 pure function rows, the web confirm rows, the board relay, the command line guards, the check list, three non-functional)
  artefacts/2026-12-14-gates-audit-configurable-checks/plans/gac-s10c2-plan.md - this plan
Edit:
  src/web-ui/modules/gate-check-results.js - runAndRecord takes the mode and the modes problem sentence from rules (new effectiveModeFor); falls back to readCheckModes() only with no settings
  src/web-ui/routes/journey.js - the second 422 body (definition of ready) gains mode: 'block' (same line, no line moves)
  governance/check-list.json - the notes of the four warn stages say an organisation's rule file can switch the stage to block
  tests/check-gac-s4-web-check-results.js - one pinned expected string (see decisions)
Read only: platform-floors.js (already owns setModesPath and the shared readModesFile; gac-s10a2 left both complete), tenant-rules.js, products.js (the board relay), governance/check-modes.json.
```

## Tasks

1. Write the failing tests first and run them (the red run is recorded below).
2. `gate-check-results.js`: add `effectiveModeFor(stage, rules)`; `runAndRecord` uses it for the mode and for `outcome.modeProblem` (the text of the `modes-unreadable` notice in `rules.notices`). The same mode feeds the rows and the outcome, so the body and the rows cannot differ.
3. `journey.js`: add `mode: 'block'` to the second 422 body (definition of ready).
4. `check-list.json`: extend the four notes.
5. Re-run the story file, the gac-s4 and sibling suites, the gate list script and the design token check.
6. Independent review with mutation checks.

## Red run (tests written first, source untouched)

`node tests/check-gac-s10c2-web-modes.js` before any source edit: 27 passed, 26 failed. Failing: T1, T2, T3, T4, T5, T10 (the organisation's block ignored: 303 instead of 422), T14 to T21 (the detail began with the modes reader's own sentence, not the notice text), T22 and T23 (the second 422 body had no `mode`), T28, T30, T44, T46, N1, N3 (mode taken from the platform file), T31 and T32 (the board advanced), T49. T43 failed in the red run because its first lookup of the check list entry was wrong, not because of the notes; it was corrected (entries are found by id `gate:<stage>`) and the notes were checked as part of the mutation checks. Guards that passed red as the plan expects: T6, T7 (definition of ready is refused by the second call), T8, T9, T11 to T13, T24 to T27, T33 to T42, T45 to T48, T50, N2.

## Decisions made while planning (not stated in the story)

- The helper is `effectiveModeFor` in `gate-check-results.js`. When `rules.settings.modes[stage]` is `warn` or `block` it is used and the problem sentence is the `modes-unreadable` notice text (or null). In every other case (no rules, `settings` null, or a missing or invalid value for the stage) the existing `readCheckModes()` is the fallback, so a malformed settings object can never produce an undefined mode.
- The test plan wraps the `readCheckModes` export to count fallback calls (T46, N1). The module calls its own binding, so an export wrapper would not see the call; the tests count reads of `governance/check-modes.json` through `fs.readFileSync` instead, which is the observable behaviour.
- The test plan says the notice text "names `governance/check-modes.json`"; the real notice text (gac-s10a2) is "the platform's own modes file could not be read; every stage is block" and does not. The tests assert the real text.
- `tests/check-gac-s4-web-check-results.js` pinned the old problem sentence (`/check-modes/`). The detail now begins with the notice text as AC6 requires, so that one regular expression became `/modes file could not be read/`. No assertion was removed or weakened in meaning (it still asserts the modes file is named as the reason).
