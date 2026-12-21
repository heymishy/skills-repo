# Make runAndRecord refuse to run when a checked stage is given no rules — Implementation Plan

> **For agent execution:** single session, one pull request. The story adds no injectable adapter of the kind CLAUDE.md D37 describes (it adds a check inside an existing function), so there is no wiring task: the one production caller already passes the resolved rules object, which the new tests prove through the real handler.

**Goal:** Make every test in the gac-s21 test plan pass (20 acceptance criteria, 48 numbered tests T1 to T48) with no scope beyond the story and the definition of ready contract.
**Branch:** `feature/gac-s21`
**Worktree:** `.worktrees/gac-s21`
**Test command:** `node tests/check-gac-s21-run-and-record-requires-rules.js` (with `NODE_PATH` set to the main checkout's `node_modules`). The full suite is not run in this worktree (it makes git commits). Also run alone: `tests/check-gac-s4-web-check-results.js`, `tests/check-gac-s10b1c1-confirm-refusal.js`, `tests/check-gac-s10b1c2-relay-wiring.js`, `tests/check-gac-s10b2a-rule-columns.js`, `tests/check-gac-s10c1a-web-thresholds.js`, `tests/check-gac-s10c2-web-modes.js`, `tests/check-gac-s1-check-list.js`, `tests/check-gac-s10a2-platform-floors-and-validator-settings.js`, `tests/check-gac-s10b2b2-refresh-link-and-memo.js`, `tests/check-gac-s10c4a-gates-settings.js`, `node scripts/check-gate-list.js`, `node scripts/check-journey-fixture-usage.js tests/check-gac-s21-run-and-record-requires-rules.js`, and every other file under `tests/` containing `gate-confirm` or `handlePostGateConfirm` (listed with a search at build time).

## Tasks

1. Write the failing tests first in the new file `tests/check-gac-s21-run-and-record-requires-rules.js` and run them (the red run is recorded below). No nested runs of other check files except the three hygiene child processes (T44 to T46).
2. `src/web-ui/modules/gate-check-results.js`: add the check as the second step of `runAndRecord` (after the unchecked-stage return, before the test-mode skip), with the fixed message; update the comment above the function.
3. `tests/check-gac-s4-web-check-results.js`: the one listed contract change, the `rules` property on the direct call in the `H1` test (assertions unchanged).
4. Run the story file and every listed existing test alone; merge current master and re-run; run the story file and the listed tests on Linux (Windows Subsystem for Linux).
5. Independent review with at least 15 mutation checks; fix findings; re-run the surviving mutations against any new tests.

## Red run (tests written first, source untouched)

`node tests/check-gac-s21-run-and-record-requires-rules.js` before any source edit: 28 passed, 20 failed, about 3.6 seconds alone. Exactly the red set the test plan predicted: T1 to T17 (the check does not exist, so the calls resolve), T41 (the handler does not reject), T46 (the `H1` call has no `rules:` yet) and T47 (a call without rules still saves rows with null columns). Everything else passed as a regression guard or control (T18 to T40, T42 to T45, T48).

## Decisions made while planning (not stated in the story)

- The unit tests call the unwrapped `runAndRecord`; only the handler tests go through a recording wrapper installed before `journey.js` is required (the shape of `tests/check-gac-s10c2-web-modes.js`).
- T15 and T16 load a fresh copy of the module and put the cached copy back afterwards, so later tests keep the shared wired module.
- The tenant-mismatch row (T38, AC12): the response body's `error` is `rule-file-unreadable` for every unreadable class (the class travels in `detail`); the test asserts `detail` is `tenant-mismatch` and the message holds the wording table's tenant-mismatch sentence.
- The handler tests build one fresh `journey.js` per request (as the merged tests do) and write each stage's passing artefact into one temporary folder.
