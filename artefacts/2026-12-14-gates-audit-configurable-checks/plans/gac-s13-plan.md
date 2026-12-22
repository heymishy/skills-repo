## Implementation plan: gac-s13, declared continuous integration checks in the gates view

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s13.md. **Test plan:** test-plans/gac-s13-test-plan.md (T1 to T35 plus T36 from the contract amendment, E1 to E5, plus real-route cases R1 to R3 and hygiene checks). **Contract:** dor/gac-s13-dor-contract.md. **Branch:** feature/gac-s13, worktree .worktrees/gac-s13. **Date:** 2026-12-22. Abbreviations: AC (Acceptance Criterion), REAL (a test using the real reader and resolver with only the repository reader doubled), CI (continuous integration).

## Facts read before planning

- `src/web-ui/modules/gates-check-rows.js` (gac-s11a) exports `renderDeclaredCheckRows`, `renderRejectedEntries` and `CHECK_ROWS_CSS`. It has no option that adds the word `declared` to each row; the contract does not list it as an edit, so, as gac-s18d did, the new module wraps each row's name cell itself.
- The resolver carries `ciChecks` and `rejections` in every state. A version 1 file gives `[]`.
- `buildSettingsView` only renders its usable parts in state `file`; the declared block must also appear in state `no-file` (AC2), so it is called outside that condition and gates itself on state `file` or `no-file`.
- `stageItem` in `src/web-ui/routes/gates.js` is the stage list renderer; it gets the guard lines through a third argument built once in `renderGatesBody` from `view.rules`; `handleGetGates` passes the page's one resolved object as `view.rules`.

## Tasks

1. New module `src/web-ui/modules/gates-declared-ci.js` (pure display, no adapter, so no wiring task): `renderDeclaredCi(resolved)`, `renderDeclaredGuards(resolved)` (a map from stage key to HTML), `isCiChecksRejection`, `DECLARED_CI_CSS`.
2. Edit `gates-settings.js`: call `renderDeclaredCi(resolved)` after the organisation's checks block; `renderRejections` leaves out `isCiChecksRejection` entries; `DECLARED_CI_CSS` joins `SETTINGS_CSS`.
3. Edit `routes/gates.js`: `renderGatesBody` builds the guard map from `view.rules` and `stageItem` adds the line under the stage heading; `handleGetGates` passes `rules` in the view.
4. Edit `tests/check-gac-s18d-org-checks-view.js` only if its T21 (a ciChecks rejection stays in the old list) fails, as the contract says; amend that one assertion.
5. Tests: `tests/check-gac-s13-declared-ci.js`, `tests/e2e/gac-s13-declared-ci.spec.js`, one entry in `tests/e2e/capability-matrix.json`. No test compares a file with origin/master.
6. Checks: design tokens on the new module and the two edited view files, `scripts/check-gate-list.js`, neighbour tests alone.

## Red record

Before any source change: `tests/check-gac-s13-declared-ci.js` ran 43 tests, 12 passed and 31 failed (the 12 passes are controls and checks of behaviour that holds before the module exists, such as the absence of a block in other states). `tests/e2e/gac-s13-declared-ci.spec.js` ran 8 cases, 4 passed (E5 tab order and R1 to R3, which hold before the module exists) and 4 failed (E1 to E4).

## Green record

`tests/check-gac-s13-declared-ci.js`: 43 passed, 0 failed, 0.4 seconds. `tests/e2e/gac-s13-declared-ci.spec.js`: 8 passed, 10.4 seconds. Neighbour files (s18d, s11a, s18a, s2, s3, s10c4a, s10c4b, s10b2b1, s19, s20, s5a, s9a, lpw-s2, s1) all pass alone; browser specs s18d, s19, s10c4b and s2 pass (33 cases). `scripts/check-gate-list.js` OK; design tokens pass with --base origin/master on the new module, `gates-settings.js` and `routes/gates.js`. Deviations: the shared row display has no option that adds the word `declared`, so the new module wraps each row name cell (as gac-s18d did); `gates-check-rows.js` is not edited. The row display shows `no description` for a declared check without one. The existing gac-s18d test T21 (a ciChecks rejection) still passed but its title said the rejection stays in the old list; only its title was amended, as the contract directs. The test plan numbers (T1 to T35) were kept; test data in the spec was shortened to the reader limits (name at most 40 characters, description at most 200).
