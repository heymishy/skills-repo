## Implementation plan: gac-s18d, an organisation's added checks in the gates view

**Story:** artefacts/2026-12-14-gates-audit-configurable-checks/stories/gac-s18d.md. **Test plan:** test-plans/gac-s18d-test-plan.md (T1 to T34 plus T9a, N1, E1 to E5, H1 to H6). **Contract:** dor/gac-s18d-dor-contract.md. **Branch:** feature/gac-s18d, worktree .worktrees/gac-s18d. **Date:** 2026-12-22. Abbreviations: AC (Acceptance Criterion), REAL (a test using the real reader and resolver with only the repository reader doubled).

## Facts read before planning

- `src/web-ui/modules/gates-check-rows.js` (gac-s11a) exports `renderAddedCheckRows(entries, { prefix })`, `renderRejectedEntries`, `CHECK_ROWS_CSS`. It has a `prefix` option but no option that adds the words `organisation's check`; the contract says the file is read, not edited, so this story adds those words itself (task 1) by wrapping each row's name cell, and does not edit the shared file.
- `buildSettingsView` in `src/web-ui/modules/gates-settings.js` builds the settings block; `renderRejections` lists every rejection. Both are edited in task 2.
- The resolver (`src/web-ui/modules/tenant-rules.js`) already carries `addedChecks`, `ciChecks`, `hash` and `rejections` in every state (gac-s18c).
- Owner amendment of 2026-12-22: the block also carries one fixed sentence about a check marked "not judged" (test T9a), directly under the sentence that checks are judged when a stage is confirmed on the web, shown when the block lists added checks.

## Tasks

1. New module `src/web-ui/modules/gates-org-checks.js` (the handler-free renderer, no adapter, no wiring task is needed): `renderOrgChecks(resolved)` returns `''` unless state is `file` and `settings` is an object; otherwise the block: heading `Your organisation's checks`; rows through `renderAddedCheckRows` with the id `org-check:<name>` (built with `buildOrgCheckId`; a name it refuses is shown as escaped text without the prefix) and the words `organisation's check` in each row; the sentence `Your organisation has added no checks.` when there are none; when there are some, the two fixed sentences; the hash line; `Rejected entries` (rejections whose setting is `addedChecks` or starts `addedChecks[`) through `renderRejectedEntries` plus `The rest of the file applies.`. Also exports `isAddedChecksRejection` and `ORG_CHECKS_CSS`.
2. Edit `gates-settings.js`: call `renderOrgChecks(resolved)` after the high minimum notices and before the rejections; `renderRejections` leaves out `isAddedChecksRejection` entries (the heading is not shown when nothing is left); add `ORG_CHECKS_CSS` to `SETTINGS_CSS`.
3. Tests: `tests/check-gac-s18d-org-checks-view.js` (plain Node), `tests/e2e/gac-s18d-org-checks.spec.js` (geometry E1 to E5 plus real-route cases R1 to R3 that drive the running server in test mode so the coverage ratchet sees server code), one entry in `tests/e2e/capability-matrix.json`.
4. Checks: design tokens on both view files, `scripts/check-gate-list.js`, neighbour tests alone. No test compares a file with origin/master.

## Red record

Before any source change: `tests/check-gac-s18d-org-checks-view.js` ran 44 tests, 15 passed and 29 failed (the 15 passes are controls and checks of unchanged behaviour: T28, T30, T31, T32, T34, R2, H2, H5, H6 and others that hold before the module exists). `tests/e2e/gac-s18d-org-checks.spec.js` ran 8 cases in 1.9 minutes, 2 passed (R1, R3: the block is absent in test mode today) and 6 failed (E1 to E5, and R2, whose first form had a wrong assertion about the check list text, fixed in the same red commit before it was committed).

## Green record

`tests/check-gac-s18d-org-checks-view.js`: 44 passed, 0 failed, 0.6 seconds. `tests/e2e/gac-s18d-org-checks.spec.js`: 8 passed, 9.2 seconds of test time. The neighbour files named in the task, `scripts/check-gate-list.js` and `scripts/check-design-tokens.js` on both view files all pass. Deviation: the shared row display has no option that adds the words `organisation's check`, so the new module wraps each row's name cell itself, and the id is built per entry (a name that cannot build one is shown without the prefix) instead of passing the one `prefix` option; `gates-check-rows.js` is not edited.

## Notes

- In test mode the real server answers `not-read-test-mode`, so real-route cases can show only that the block is absent there (AC3) and that the settings block and platform parts render; the block's own body is exercised by the Node tests and the geometry spec.
